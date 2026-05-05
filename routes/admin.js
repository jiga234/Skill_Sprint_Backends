const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Task = require('../models/Task');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

// Get global stats
router.get('/stats', [auth, admin], async (req, res) => {
    try {
        const userCount = await User.countDocuments();
        const startupCount = await User.countDocuments({ role: 'startup' });
        const studentCount = await User.countDocuments({ role: 'student' });
        const taskCount = await Task.countDocuments();
        const appCount = await Application.countDocuments();

        res.json({
            users: userCount,
            startups: startupCount,
            students: studentCount,
            tasks: taskCount,
            applications: appCount
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get Student Leaderboard
router.get('/leaderboard', [auth, admin], async (req, res) => {
    try {
        const leaderboard = await Application.aggregate([
            { $match: { status: 'accepted' } },
            { $group: { _id: '$student', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 5 },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'student' } },
            { $unwind: '$student' },
            { $project: { name: '$student.name', email: '$student.email', count: 1 } }
        ]);
        res.json(leaderboard);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all users
router.get('/users', [auth, admin], async (req, res) => {
    try {
        const users = await User.find().select('-password').sort({ createdAt: -1 });
        res.json(users);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete user
router.delete('/users/:id', [auth, admin], async (req, res) => {
    try {
        await User.findByIdAndDelete(req.params.id);
        // Cascading delete tasks and applications
        await Task.deleteMany({ startup: req.params.id });
        await Application.deleteMany({ student: req.params.id });
        res.json({ message: 'User and associated data deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Toggle user verification
router.patch('/users/:id/verify', [auth, admin], async (req, res) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) return res.status(404).json({ message: 'User not found' });
        
        user.isVerified = !user.isVerified;
        await user.save();

        if (user.isVerified) {
            await new Notification({
                user: user._id,
                message: "Your profile has been officially verified by the SkillSprint Admin team! 🛡️",
                type: 'status_update'
            }).save();
        }

        res.json(user);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all tasks
router.get('/tasks', [auth, admin], async (req, res) => {
    try {
        const tasks = await Task.find().populate('startup', 'name email').sort({ createdAt: -1 });
        res.json(tasks);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete task
router.delete('/tasks/:id', [auth, admin], async (req, res) => {
    try {
        await Task.findByIdAndDelete(req.params.id);
        await Application.deleteMany({ task: req.params.id });
        res.json({ message: 'Task deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all applications
router.get('/applications', [auth, admin], async (req, res) => {
    try {
        const applications = await Application.find()
            .populate('student', 'name email bio skills githubLink portfolioLink phone address paymentDetails')
            .populate({
                path: 'task',
                select: 'title stipend',
                populate: { path: 'startup', select: 'name' }
            })
            .sort({ createdAt: -1 });
        res.json(applications);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete application
router.delete('/applications/:id', [auth, admin], async (req, res) => {
    try {
        await Application.findByIdAndDelete(req.params.id);
        res.json({ message: 'Application deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Toggle task verification
router.patch('/tasks/:id/verify', [auth, admin], async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });
        
        task.isVerified = !task.isVerified;
        await task.save();

        if (task.isVerified) {
            await new Notification({
                user: task.startup,
                message: `Your task "${task.title}" has been verified! It now carries the official trust badge. 🚀`,
                type: 'status_update',
                link: '/marketplace'
            }).save();
        }

        res.json(task);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const Announcement = require('../models/Announcement');

// Get all announcements (Admin)
router.get('/announcements', [auth, admin], async (req, res) => {
    try {
        const announcements = await Announcement.find().sort({ createdAt: -1 });
        res.json(announcements);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create announcement
router.post('/announcements', [auth, admin], async (req, res) => {
    try {
        const { title, message, type, target } = req.body;
        const newAnn = new Announcement({ title, message, type, target });
        await newAnn.save();
        res.json(newAnn);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete announcement
router.delete('/announcements/:id', [auth, admin], async (req, res) => {
    try {
        await Announcement.findByIdAndDelete(req.params.id);
        res.json({ message: 'Announcement deleted' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
