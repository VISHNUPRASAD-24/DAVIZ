import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";

import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });
console.log("-----------------------------------------");
console.log("OpenRouter Key:", process.env.OPENROUTER_API_KEY ? "✅ Loaded" : "❌ Missing");
console.log("-----------------------------------------");

import studentRoutes from "./routes/studentRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import timetableRoutes from "./routes/timetableRoutes.js";
import examRoutes from "./routes/examRoutes.js";
import feeRoutes from "./routes/feeRoutes.js";
import noticeRoutes from "./routes/noticeRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";
import marksRoutes from "./routes/marksRoutes.js";
import academicsRoutes from "./routes/academicsRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import importRoutes from "./routes/importRoutes.js";
import { getStudentData } from './services/studentQueryService.js';

const app = express();

app.use(cors());
app.use(express.json());

// Graceful offline fallback when MongoDB is not connected
app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState === 1) {
    return next();
  }
  if (req.path.startsWith('/chat')) {
    return next();
  }
  if (req.method === 'GET') {
    if (req.path === '/analytics/overview') {
      return res.json({
        totalStudents: 0,
        totalSubjects: 0,
        averageMarks: 0,
        averageAttendance: 0,
        upcomingExams: 0,
        notices: 0
      });
    }
    if (req.path === '/students' || req.path.startsWith('/students')) {
      if (req.path === '/students' || req.path === '/students/') {
        return res.json({
          success: true,
          total: 0,
          totalPages: 1,
          currentPage: parseInt(req.query.page || '1', 10),
          students: []
        });
      }
      return res.status(404).json({ success: false, message: 'Student not found' });
    }
    if (req.path.startsWith('/academics') || req.path.startsWith('/attendance')) {
      return res.json({ success: true, count: 0, data: [] });
    }
    if (req.path.startsWith('/exams') || req.path.startsWith('/fees') || req.path.startsWith('/notices') || req.path.startsWith('/timetable') || req.path.startsWith('/marks')) {
      return res.json([]);
    }
    return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
  }
  return res.status(503).json({
    success: false,
    error: 'Service temporarily unavailable (database offline)',
    message: 'Database offline'
  });
});

app.use("/api/students", studentRoutes);
app.use("/chat", chatRoutes); // Primary chat endpoint
app.use("/api/chat", chatRoutes); // API alias
app.use("/api/timetable", timetableRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/fees", feeRoutes);
app.use("/api/notices", noticeRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/marks", marksRoutes);
app.use("/api/academics", academicsRoutes);
app.use("/api/import", importRoutes);

// Direct Aliases for AI Chatbot
app.get("/api/student/:regNo", async (req, res) => {
  try {
    const data = await getStudentData(req.params.regNo);
    if (data) {
      res.json(data);
    } else {
      res.status(404).json({ message: "Student not found" });
    }
  } catch (err) { 
    console.error("Error in /api/student alias:", err);
    res.status(500).json({ error: err.message }); 
  }
});

app.get("/api/attendance/:regNo", async (req, res) => {
  try {
    const Attendance = (await import('../database/models/Attendance.js')).default;
    const records = await Attendance.find({ regNo: req.params.regNo });
    res.json(records || []);
  } catch (err) { res.status(500).json([]); }
});

app.get("/api/academics/:regNo", async (req, res) => {
  try {
    const Marks = (await import('../database/models/Marks.js')).default;
    const records = await Marks.find({ regNo: req.params.regNo });
    res.json(records || []);
  } catch (err) { res.status(500).json([]); }
});

app.use("/api/analytics", analyticsRoutes);

// Mongoose offline error middleware
app.use((err, req, res, next) => {
  if (
    err?.name === 'MongooseError' ||
    err?.name === 'MongoNetworkError' ||
    (err?.message && err.message.includes('buffering timed out'))
  ) {
    console.warn('[AI Studio] Database offline — returning mock empty response');
    if (req.method === 'GET') {
      return res.json(req.path.endsWith('s') || req.path.endsWith('s/') ? [] : {});
    }
    return res.status(503).json({ error: 'Service temporarily unavailable (database offline)' });
  }
  next(err);
});

// Serve built frontend static files
const frontendDistPath = path.join(__dirname, "../frontend/dist");
app.use(express.static(frontendDistPath));

// SPA fallback for client-side routes
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/chat')) {
    return res.sendFile(path.join(frontendDistPath, "index.html"));
  }
  next();
});

const PORT = process.env.PORT || 3000;

mongoose.set('bufferCommands', false);
mongoose
  .connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/daviz", {
    serverSelectionTimeoutMS: 2000
  })
  .then(() => {
    console.log("-----------------------------------------");
    console.log("✅ MongoDB Connected Successfully");
    console.log("-----------------------------------------");
  })
  .catch((err) => {
    console.warn("⚠️ MongoDB not connected — some database features will use offline fallback:", err.message);
  });

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 DAVIZ Server running on http://0.0.0.0:${PORT}`);
  console.log(`🔗 API Endpoint: http://localhost:${PORT}/api`);
  console.log("-----------------------------------------");
});
