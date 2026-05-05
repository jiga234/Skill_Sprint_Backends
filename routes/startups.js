const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Task = require('../models/Task');

// Get public profile for a startup
router.get('/:id', async (req, res) => {
    try {
        const startup = await User.findById(req.params.id).select('name email bio isVerified createdAt role');
        if (!startup || startup.role !== 'startup') {
            return res.status(404).json({ message: 'Startup not found' });
        }

        // Fetch their active tasks
        const tasks = await Task.find({ startup: startup._id }).sort({ createdAt: -1 });

        res.json({ startup, tasks });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Talent Discovery: Get all verified students (Startup only)
const auth = require('../middleware/auth');
router.get('/discovery/students', auth, async (req, res) => {
    try {
        if (req.user.role !== 'startup') {
            return res.status(403).json({ message: 'Only startups can access talent discovery' });
        }
        const students = await User.find({ role: 'student' })
            .select('name email bio skills githubLink portfolioLink isVerified createdAt')
            .sort({ isVerified: -1, createdAt: -1 });
        res.json(students);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
