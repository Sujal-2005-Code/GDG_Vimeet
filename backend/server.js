require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const mongoose = require('mongoose');

const Application = require('./models/Application');
const { syncToExcel, buildWorkbook } = require('./utils/excel');
const { sendWhatsAppMessage } = require('./utils/whatsapp');
const { sendEmailMessage } = require('./utils/email');
const { requireAdmin } = require('./middleware/adminAuth');
const { applicationRateLimit } = require('./middleware/applicationRateLimit');
const { validateApplication } = require('./utils/validateApplication');
const { getMongoUri } = require('./utils/mongoConnection');
const adminRoutes = require('./routes/admin');
const chatRoutes = require('./routes/chat');
const queriesRoutes = require('./routes/queries');
const adminQueriesRoutes = require('./routes/adminQueries');
const teamsRoutes = require('./routes/teams');
const adminTeamsRoutes = require('./routes/adminTeams');
const facultyRoutes = require('./routes/faculty');
const adminFacultyRoutes = require('./routes/adminFaculty');

const app = express();
const PORT = process.env.PORT || 5000;

// Recruitment intake switch — mirrors `recruitmentOpen` in
// frontend/src/data/site.js. The frontend hides the form when closed, but
// this is what actually stops a submission POSTed straight to the API.
// Flip both back to true (and redeploy) to reopen applications.
const REGISTRATIONS_OPEN = false;

// Behind the hosting provider's reverse proxy so req.ip / secure cookies
// reflect the real client instead of the proxy.
app.set('trust proxy', 1);

// CORS_ORIGIN may add the production frontend's exact origin(s).
const allowedOrigins = new Set([
  'https://gdg-vimeet.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean),
]);

// Middleware
// Standard security headers (nosniff, no X-Powered-By, frame/referrer rules…).
// HSTS is left to the Vercel edge that terminates TLS for the public domain, and
// the cross-origin resource policy stays permissive so the CORS setup below is
// the single place that decides which origins may call the API.
app.use(helmet({ hsts: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
// Capped: the largest legitimate payload is a recruitment form submission.
// Without a limit, any public endpoint will accept multi-megabyte bodies.
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());

/**
 * Trigger Excel sync with all applications from DB
 */
async function updateExcelSheet() {
  try {
    const apps = await Application.find().sort({ submittedAt: -1 });
    await syncToExcel(apps);
  } catch (err) {
    console.error('Failed to trigger excel sync:', err);
  }
}

// Routes

// Public health check — tells you at a glance which build is running, so a
// stale deploy is obvious without digging through dashboards.
const STARTED_AT = new Date().toISOString();
const MONGO_STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];
function healthCheck(req, res) {
  const readyState = mongoose.connection.readyState;
  res.status(200).json({
    status: readyState === 1 ? 'ok' : 'degraded',
    mongo: {
      connected: readyState === 1,
      state: MONGO_STATES[readyState] || 'unknown',
    },
    startedAt: STARTED_AT,
    routes: [
      'POST /api/applications',
      'GET /api/applications',
      'PUT /api/applications/:id',
      'DELETE /api/applications/:id',
      'DELETE /api/applications',
      'POST /api/applications/export',
      'POST /api/admin/login',
      'POST /api/chat',
      'GET /api/chat/suggestions',
      'POST /api/queries',
      'GET /api/admin/queries',
      'PATCH /api/admin/queries/:id',
      'DELETE /api/admin/queries/:id',
    ],
  });
}
app.get('/health', healthCheck);
app.get('/api/health', healthCheck);

app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/queries', queriesRoutes);
app.use('/api/admin/queries', adminQueriesRoutes);
app.use('/api/teams', teamsRoutes);
app.use('/api/admin/teams', adminTeamsRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/admin/faculty', adminFacultyRoutes);

// POST (not GET) so a filtered export can send any number of application IDs.
app.post('/api/applications/export', requireAdmin, async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : null;
    const applications = await Application.find(ids ? { id: { $in: ids } } : {})
      .sort({ submittedAt: -1 })
      .lean();

    const buffer = await buildWorkbook(applications).xlsx.writeBuffer();
    const filename = `GDG_ViMEET_Recruitment_${new Date().toISOString().slice(0, 10)}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  } catch (error) {
    console.error('Error exporting applications:', error);
    res.status(500).json({ error: 'Failed to export applications' });
  }
});

// GET all applications — admin only
app.get('/api/applications', requireAdmin, async (req, res) => {
  try {
    const applications = await Application.find().sort({ submittedAt: -1 });
    res.json(applications);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

// POST a new application — public, so every field is validated and
// allowlisted server-side (see utils/validateApplication.js). A client can
// never set status, id, or any field outside this explicit list.
app.post('/api/applications', applicationRateLimit, async (req, res) => {
  if (!REGISTRATIONS_OPEN) {
    return res.status(403).json({ error: 'Registrations are currently closed.' });
  }

  const { error, application } = validateApplication(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const newApplication = new Application({
      id: 'gdg-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
      ...application,
    });
    const saved = await newApplication.save();

    // Sync to excel in the background
    updateExcelSheet();

    // Send WhatsApp message in the background (Disabled for now)
    // const whatsappMessage = `your application has been submited successfully, please join the below whatsapp group for the further information, [Insert WhatsApp Group Link Here]`;
    // sendWhatsAppMessage(application.mobile, whatsappMessage);

    // Send Email message in the background (always present — validated above)
    const emailSubject = "Application Received - GDG Vimeet";
    const emailHtml = `
        <div style="font-family: 'Google Sans', Roboto, 'Helvetica Neue', sans-serif; background-color: #eef2f6; padding: 40px 15px; margin: 0;">
          <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 40px rgba(0,0,0,0.1);">
            
            <!-- Hero Header -->
            <div style="background-color: #4285F4; padding: 50px 20px; text-align: center; position: relative;">
              <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Google_%22G%22_logo.svg/120px-Google_%22G%22_logo.svg.png" alt="Google Logo" style="height: 55px; background-color: white; border-radius: 50%; padding: 12px; margin-bottom: 25px; box-shadow: 0 6px 15px rgba(0,0,0,0.2);">
              <h1 style="margin: 0; color: #ffffff; font-size: 34px; font-weight: 800; letter-spacing: -0.5px;">Welcome to GDG!</h1>
              <p style="margin: 12px 0 0 0; color: #e8f0fe; font-size: 18px; font-weight: 500; opacity: 0.9;">ViMEET Campus Chapter</p>
            </div>
            
            <!-- Google Color Line -->
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="height: 6px; line-height: 6px; font-size: 6px;">
              <tr>
                <td width="25%" style="background-color: #4285F4;">&nbsp;</td>
                <td width="25%" style="background-color: #EA4335;">&nbsp;</td>
                <td width="25%" style="background-color: #FBBC05;">&nbsp;</td>
                <td width="25%" style="background-color: #34A853;">&nbsp;</td>
              </tr>
            </table>
            
            <!-- Body Content -->
            <div style="padding: 40px 35px;">
              <h3 style="color: #202124; margin-top: 0; font-size: 22px; font-weight: 700;">Hi ${application.fullName}, 👋</h3>
              <p style="color: #4d5156; line-height: 1.8; font-size: 16px;">Your application has been received successfully! We are beyond excited that you're taking the first step to join our vibrant community of student developers.</p>
              
              <!-- Styled Applicant Details Card -->
              <div style="background: #f8f9fa; border: 1px solid #e8eaed; border-radius: 12px; padding: 25px; margin: 35px 0;">
                <h4 style="margin: 0 0 20px 0; color: #1a73e8; font-size: 13px; text-transform: uppercase; letter-spacing: 1.2px; border-bottom: 2px solid #e8eaed; padding-bottom: 12px;">Your Application Profile</h4>
                
                <table style="width: 100%; border-collapse: collapse; font-size: 15px;">
                  <tr>
                    <td style="padding: 12px 0; color: #70757a; width: 40%; border-bottom: 1px dashed #dadce0;">Application ID</td>
                    <td style="padding: 12px 0; color: #1a73e8; font-weight: 700; text-align: right; border-bottom: 1px dashed #dadce0; font-family: monospace; font-size: 16px;">${saved.id}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #70757a; border-bottom: 1px dashed #dadce0;">Full Name</td>
                    <td style="padding: 12px 0; color: #202124; font-weight: 600; text-align: right; border-bottom: 1px dashed #dadce0;">${application.fullName}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #70757a; border-bottom: 1px dashed #dadce0;">Roll No</td>
                    <td style="padding: 12px 0; color: #202124; font-weight: 600; text-align: right; border-bottom: 1px dashed #dadce0;">${application.rollNo}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #70757a; border-bottom: 1px dashed #dadce0;">Department</td>
                    <td style="padding: 12px 0; color: #202124; font-weight: 600; text-align: right; border-bottom: 1px dashed #dadce0;">${application.department}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #70757a; border-bottom: 1px dashed #dadce0;">Year</td>
                    <td style="padding: 12px 0; color: #202124; font-weight: 600; text-align: right; border-bottom: 1px dashed #dadce0;">${application.year}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #70757a; border-bottom: 1px dashed #dadce0;">Mobile</td>
                    <td style="padding: 12px 0; color: #202124; font-weight: 600; text-align: right; border-bottom: 1px dashed #dadce0;">${application.mobile}</td>
                  </tr>
                  <tr>
                    <td style="padding: 12px 0; color: #70757a;">Selected Teams</td>
                    <td style="padding: 12px 0; color: #34A853; font-weight: 700; text-align: right;">${application.teams.join(', ')}</td>
                  </tr>
                </table>
              </div>
              
              <!-- Info Alert Box -->
              <div style="background-color: #e8f0fe; border-left: 4px solid #1a73e8; padding: 20px; border-radius: 0 8px 8px 0; margin-bottom: 30px;">
                <h4 style="margin: 0 0 8px 0; color: #174ea6; font-size: 16px;">📢 Action Required</h4>
                <p style="margin: 0; color: #1967d2; font-size: 15px; line-height: 1.6;">Don't miss out on important announcements! Join our WhatsApp community right now to stay in the loop for the next steps.</p>
              </div>
              
              <!-- CTA Button -->
              <div style="text-align: center; margin: 45px 0 20px 0;">
                <a href="https://chat.whatsapp.com/LsZwCbBMq93BpPwJzndNqy?s=cl&p=a&mlu=4&ilr=4" style="background-color: #1a73e8; color: #ffffff; padding: 18px 40px; text-decoration: none; border-radius: 50px; font-weight: 600; font-size: 18px; display: inline-block; box-shadow: 0 6px 20px rgba(26, 115, 232, 0.4); text-transform: uppercase; letter-spacing: 1px;">Join WhatsApp Group</a>
              </div>
            </div>
            
            <!-- Dark Footer -->
            <div style="background-color: #202124; padding: 35px 30px; text-align: center;">
              <p style="margin: 0; color: #ffffff; font-size: 16px; font-weight: 600; letter-spacing: 0.5px;">Google Developer Groups on Campus</p>
              <p style="margin: 10px 0 0 0; color: #9aa0a6; font-size: 13px; line-height: 1.6;">Vishwaniketan's Institute of Management Entrepreneurship and Engineering Technology</p>
              <hr style="border: 0; border-top: 1px solid #3c4043; margin: 25px 0;">
              <p style="margin: 0; color: #5f6368; font-size: 12px;">This is an automated message. Please do not reply directly to this email.</p>
            </div>
            
          </div>
        </div>
      `;
    sendEmailMessage(application.email, emailSubject, emailHtml);

    res.status(201).json({ success: true, data: saved });
  } catch (error) {
    console.error('Error creating application:', error);
    res.status(400).json({ error: 'Failed to save application' });
  }
});

// PUT (update) application status — admin only
app.put('/api/applications/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    
    const updated = await Application.findOneAndUpdate(
      { id },
      { status },
      { new: true }
    );
    
    if (!updated) {
      return res.status(404).json({ error: 'Application not found' });
    }

    // Sync to excel in the background
    updateExcelSheet();

    // Return the updated applications list (to match frontend expected return value for db.updateApplicationStatus)
    const allApps = await Application.find().sort({ submittedAt: -1 });
    res.json(allApps);
  } catch (error) {
    res.status(400).json({ error: 'Failed to update status' });
  }
});

// DELETE all applications — admin only. Requires an explicit confirmation
// phrase in the body so a stray/scripted call can't wipe every record.
app.delete('/api/applications', requireAdmin, async (req, res) => {
  try {
    // Accept the confirmation from the query string as well as the body —
    // some proxies drop the body of a DELETE request.
    const confirm = req.query?.confirm ?? req.body?.confirm;
    if (confirm !== 'DELETE ALL') {
      return res.status(400).json({ error: 'Missing confirmation' });
    }

    const result = await Application.deleteMany({});

    // Sync to excel in the background (now empty)
    updateExcelSheet();

    res.json({ success: true, deletedCount: result.deletedCount });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete applications' });
  }
});

// DELETE a single application — admin only
app.delete('/api/applications/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Application.findOneAndDelete({ id });

    if (!deleted) {
      return res.status(404).json({ error: 'Application not found' });
    }

    // Sync to excel in the background
    updateExcelSheet();

    const allApps = await Application.find().sort({ submittedAt: -1 });
    res.json(allApps);
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete application' });
  }
});

function safeMongoError(error) {
  return String(error?.message || error)
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'`]+/gi, '[redacted MongoDB URI]');
}

async function startServer() {
  const mongoUri = getMongoUri();

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 15000 });
  } catch (error) {
    console.error(
      `MongoDB connection failed: ${safeMongoError(error)}. Check the MONGODB_URI and Atlas Network Access settings; URL-encode reserved characters in credentials.`
    );
    throw new Error('Backend startup aborted because MongoDB could not be reached.');
  }

  console.log('Connected to MongoDB successfully.');
  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected; Mongoose will attempt to reconnect.');
  });
  mongoose.connection.on('reconnected', () => {
    console.log('MongoDB reconnected successfully.');
  });
  mongoose.connection.on('error', (error) => {
    console.error(`MongoDB connection error: ${safeMongoError(error)}`);
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend server listening on 0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
