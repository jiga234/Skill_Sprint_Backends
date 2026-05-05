const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const User = require('../models/User');
const auth = require('../middleware/auth');

// Get all tasks
router.get('/', async (req, res) => {
    try {
        const tasks = await Task.find().populate('startup', 'name');
        res.json(tasks);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get Platform Stats (Public)
router.get('/stats/public', async (req, res) => {
    try {
        const studentCount = await User.countDocuments({ role: 'student' });
        const startupCount = await User.countDocuments({ role: 'startup' });
        const taskCount = await Task.countDocuments();
        const completedTasks = await Application.countDocuments({ status: 'accepted' });
        
        res.json({
            students: studentCount,
            startups: startupCount,
            tasks: taskCount,
            completed: completedTasks
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get tasks applied to by current student
router.get('/my-applications', auth, async (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ message: 'Only students can have applications' });
        }
        const applications = await Application.find({ student: req.user.id })
            .populate({
                path: 'task',
                populate: { path: 'startup', select: 'name' }
            });
        res.json(applications);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get tasks posted by current startup with their applications
router.get('/my-tasks', auth, async (req, res) => {
    try {
        if (req.user.role !== 'startup') {
            return res.status(403).json({ message: 'Only startups can view their tasks' });
        }
        const tasks = await Task.find({ startup: req.user.id });
        
        // For each task, find its applications
        const tasksWithApps = await Promise.all(tasks.map(async (task) => {
            const apps = await Application.find({ task: task._id }).populate('student', 'name email');
            return { ...task.toObject(), applications: apps };
        }));

        res.json(tasksWithApps);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Create task (Startup only)
router.post('/', auth, async (req, res) => {
    try {
        if (req.user.role !== 'startup') {
            return res.status(403).json({ message: 'Only startups can post tasks' });
        }
        const { title, description, category, stipend, duration } = req.body;
        const newTask = new Task({
            title, description, startup: req.user.id, category, stipend, duration
        });
        await newTask.save();
        res.json(newTask);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Apply for task (Student only)
router.post('/:id/apply', auth, async (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ message: 'Only students can apply' });
        }
        const studentId = req.user.id;
        const taskId = req.params.id;

        const task = await Task.findById(taskId);
        if (!task) return res.status(404).json({ message: 'Task not found' });

        const existingApp = await Application.findOne({ task: taskId, student: studentId });
        if (existingApp) {
            return res.status(400).json({ message: 'Already applied for this task' });
        }

        const { proposal } = req.body;
        const application = new Application({
            task: taskId,
            student: studentId,
            proposal
        });
        await application.save();

        // Create notification for startup
        await Notification.create({
            user: task.startup,
            message: `A new student has applied for your task: ${task.title}`,
            type: 'application',
            link: '/dashboard/startup'
        });

        // Also update task applicants count (optional, but good for backward compat if needed)
        await Task.findByIdAndUpdate(taskId, { $addToSet: { applicants: studentId } });

        res.json({ message: 'Application successful', application });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete task (Startup only)
router.delete('/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'startup') {
            return res.status(403).json({ message: 'Only startups can delete tasks' });
        }

        const task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });

        if (task.startup.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        await Task.findByIdAndDelete(req.params.id);
        // Delete all applications for this task
        await Application.deleteMany({ task: req.params.id });

        res.json({ message: 'Task deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get saved tasks (Student only)
router.get('/saved', auth, async (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ message: 'Only students can have saved tasks' });
        }
        const user = await User.findById(req.user.id).populate({
            path: 'savedTasks',
            populate: { path: 'startup', select: 'name' }
        });
        res.json(user.savedTasks);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update task (Startup only)
router.patch('/:id', auth, async (req, res) => {
    try {
        if (req.user.role !== 'startup') {
            return res.status(403).json({ message: 'Only startups can update tasks' });
        }

        let task = await Task.findById(req.params.id);
        if (!task) return res.status(404).json({ message: 'Task not found' });

        if (task.startup.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        const { title, description, category, stipend, duration, status } = req.body;
        const previousStatus = task.status;
        
        task = await Task.findByIdAndUpdate(
            req.params.id,
            { title, description, category, stipend, duration, status },
            { new: true }
        );

        // If task is marked as completed, issue certificates to accepted students
        if (status === 'completed' && previousStatus !== 'completed') {
            const Certificate = require('../models/Certificate');
            const acceptedApps = await Application.find({ task: req.params.id, status: 'accepted' });
            
            for (const app of acceptedApps) {
                const crypto = require('crypto');
                const certId = `SS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
                
                await Certificate.create({
                    student: app.student,
                    task: task._id,
                    startup: task.startup,
                    certificateId: certId,
                    skillsVerified: [task.category]
                });

                await Notification.create({
                    user: app.student,
                    message: `Congratulations! You've received a Certificate of Completion for: ${task.title}`,
                    type: 'status_update',
                    link: '/dashboard/student'
                });
            }
        }

        res.json(task);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Toggle save task (Student only)
router.post('/:id/save', auth, async (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ message: 'Only students can save tasks' });
        }
        const user = await User.findById(req.user.id);
        const taskId = req.params.id;
        
        const isSaved = user.savedTasks.includes(taskId);
        if (isSaved) {
            user.savedTasks = user.savedTasks.filter(id => id.toString() !== taskId);
        } else {
            user.savedTasks.push(taskId);
        }
        
        await user.save();
        res.json({ message: isSaved ? 'Task removed from saved' : 'Task saved successfully', savedTasks: user.savedTasks });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get my certificates (Student only)
router.get('/my-certificates', auth, async (req, res) => {
    try {
        const Certificate = require('../models/Certificate');
        const certificates = await Certificate.find({ student: req.user.id })
            .populate('task', 'title category')
            .populate('startup', 'name')
            .sort({ issueDate: -1 });
        res.json(certificates);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get Leaderboard (Public)
router.get('/leaderboard', async (req, res) => {
    try {
        // Top Students (by accepted applications/tasks completed)
        const topStudents = await Application.aggregate([
            { $match: { status: 'accepted' } },
            { $group: { _id: '$student', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'details' } },
            { $unwind: '$details' },
            { $project: { name: '$details.name', score: '$count', isVerified: '$details.isVerified', bio: '$details.bio' } }
        ]);

        // Top Startups (by tasks posted)
        const topStartups = await Task.aggregate([
            { $group: { _id: '$startup', count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
            { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'details' } },
            { $unwind: '$details' },
            { $project: { name: '$details.name', score: '$count', isVerified: '$details.isVerified' } }
        ]);

        res.json({ students: topStudents, startups: topStartups });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;


