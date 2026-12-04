require('dotenv').config();

const fs = require('fs');
const express = require('express');
const multer = require('multer');
const nodemailer = require('nodemailer');
const path = require('path');
const fetch = require('node-fetch');

const app = express();
const port = process.env.PORT || 3001;
const RESOURCE_FILES = Object.freeze({
  'ad-campaign-sales': {
    title: 'Successful Ad Campaign Creation for Sales',
    fileName: 'Facebook AD Campaign አሰራር.pdf'
  },
  'marketplace-sales': {
    title: 'How to Sell Product on Marketplace Facebook',
    fileName: 'Facebook Marketplace.pdf'
  },
  'tiktok-promote': {
    title: 'How to Run TikTok Promote for Business',
    fileName: 'Tik Tok Promote.pdf'
  }
});
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, callback) => {
    if (file.mimetype === 'application/pdf' || file.mimetype.startsWith('image/')) {
      return callback(null, true);
    }

    return callback(new Error('Only photo or PDF files are accepted.'));
  }
});

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

async function sendTelegramMessage(botToken, chatId, text) {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text })
  });

  if (!response.ok) {
    throw new Error(`Telegram notification failed with HTTP ${response.status}.`);
  }
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/send-resource', async (req, res) => {
  try {
    const { name, email, phone, resource } = req.body;

    if (!name || !email || !phone || !resource) {
      return res.status(400).json({ message: 'Please complete all fields before downloading.' });
    }

    const selectedResource = RESOURCE_FILES[resource];
    if (!selectedResource) {
      return res.status(404).json({ message: 'The selected resource was not found.' });
    }

    const pdfPath = path.join(__dirname, 'public', 'doc', selectedResource.fileName);
    if (!fs.existsSync(pdfPath)) {
      return res.status(404).json({ message: 'The PDF file could not be found on the server.' });
    }

    const gmailUser = process.env.GMAIL_USER;
    const gmailPassword = process.env.GMAIL_APP_PASSWORD;
    const adminEmail = process.env.ADMIN_EMAIL || 'eagletrainingcenter09@gmail.com';

    if (!gmailUser || !gmailPassword) {
      return res.status(503).json({
        message: 'Email delivery is not configured yet. Set GMAIL_USER and GMAIL_APP_PASSWORD in the environment before testing PDF delivery.'
      });
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: gmailUser, pass: gmailPassword }
    });

    await transporter.sendMail({
      from: gmailUser,
      to: email,
      cc: adminEmail,
      subject: `Your ${selectedResource.title} PDF`,
      text: `Hello ${name},\n\nThank you for requesting the ${selectedResource.title} guide. Your PDF is attached below.\n\nBest regards,\nEagle Training Center`,
      attachments: [{
        filename: selectedResource.fileName,
        content: fs.readFileSync(pdfPath),
        contentType: 'application/pdf'
      }]
    });

    return res.json({
      message: `The PDF has been sent to ${email}. Check your inbox and spam folder.`
    });
  } catch (error) {
    console.error('Resource delivery failed:', error);
    return res.status(500).json({
      message: 'Something went wrong while sending the PDF. Please try again.'
    });
  }
});

app.post('/api/lead', async (req, res) => {
  try {
    const { source } = req.body;
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';

    if (!['hero', 'free'].includes(source)) {
      return res.status(400).json({ message: 'Invalid signup type.' });
    }

    if (!email || (source === 'free' && (!name || !phone))) {
      return res.status(400).json({ message: 'Please complete all required fields.' });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const gmailUser = process.env.GMAIL_USER;
    const gmailPassword = process.env.GMAIL_APP_PASSWORD;
    const adminEmail = process.env.ADMIN_EMAIL || 'eagletrainingcenter09@gmail.com';
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    const hasMailConfig = Boolean(gmailUser && gmailPassword);
    const hasTelegramConfig = Boolean(botToken && chatId);

    if (!hasMailConfig && !hasTelegramConfig) {
      return res.status(503).json({
        message: 'Signup notifications are not configured. Add email or Telegram credentials to the server environment.'
      });
    }

    const signupType = source === 'hero' ? 'Hero email signup' : 'Free registration request';
    const details = [
      signupType,
      name && `Name: ${name.replace(/\s+/g, ' ')}`,
      `Email: ${email}`,
      phone && `Phone: ${phone.replace(/\s+/g, ' ')}`
    ].filter(Boolean).join('\n');

    if (hasMailConfig) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailPassword }
      });

      await transporter.sendMail({
        from: gmailUser,
        to: adminEmail,
        subject: signupType,
        text: details
      });
    }

    if (hasTelegramConfig) {
      await sendTelegramMessage(botToken, chatId, details);
    }

    return res.json({
      message: source === 'hero'
        ? 'Thanks for signing up. We will be in touch.'
        : 'Your free registration request has been submitted. We will contact you soon.'
    });
  } catch (error) {
    console.error('Signup notification failed:', error);
    return res.status(500).json({
      message: 'Something went wrong while processing your signup. Please try again.'
    });
  }
});

app.post('/api/register', upload.single('paymentScreenshot'), async (req, res) => {
  try {
    const { name, phone, email, course, mode, payment } = req.body;

    if (!name || !phone || !email || !course || !mode || !payment) {
      return res.status(400).json({ message: 'Missing required form fields.' });
    }

    const adminEmail = process.env.ADMIN_EMAIL || 'eagletrainingcenter09@gmail.com';
    const gmailUser = process.env.GMAIL_USER;
    const gmailPassword = process.env.GMAIL_APP_PASSWORD;
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    const hasMailConfig = Boolean(gmailUser && gmailPassword);
    const hasTelegramConfig = Boolean(botToken && chatId);

    if (!hasMailConfig && !hasTelegramConfig) {
      return res.status(503).json({
        message: 'Email and Telegram delivery are not configured yet. Add real credentials before testing submissions.'
      });
    }

    const attachmentName = req.file ? req.file.originalname : 'no-screenshot-uploaded';
    const details = [
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Email: ${email}`,
      `Program: ${course}`,
      `Class type: ${mode}`,
      `Payment: ${payment}`,
      `Payment screenshot: ${attachmentName}`
    ].join('\n');

    if (hasMailConfig) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: gmailPassword
        }
      });

      await transporter.sendMail({
        from: gmailUser,
        to: adminEmail,
        subject: 'New training registration',
        text: details,
        attachments: req.file
          ? [{ filename: req.file.originalname, content: req.file.buffer, contentType: req.file.mimetype }]
          : []
      });
    }

    if (hasTelegramConfig) {
      await sendTelegramMessage(botToken, chatId, details);
    }

    return res.json({ message: 'Registration submitted successfully.' });
  } catch (error) {
    console.error('Registration submission failed:', error);
    return res.status(500).json({
      message: 'Something went wrong while processing the registration.'
    });
  }
});

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError || error.message === 'Only photo or PDF files are accepted.') {
    return res.status(400).json({ message: error.message });
  }

  return next(error);
});

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

module.exports = app;
