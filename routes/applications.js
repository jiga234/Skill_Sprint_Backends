const express = require('express');
const router = express.Router();
const Application = require('../models/Application');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');

// Update application status (Startup only)
router.patch('/:id/status', auth, async (req, res) => {
    try {
        if (req.user.role !== 'startup') {
            return res.status(403).json({ message: 'Only startups can update application status' });
        }

        const { status } = req.body;
        if (!['accepted', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const application = await Application.findById(req.params.id).populate('task');
        if (!application) return res.status(404).json({ message: 'Application not found' });

        // Verify the task belongs to the logged-in startup
        const task = await Task.findById(application.task);
        if (task.startup.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        application.status = status;
        await application.save();

        res.json(application);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Submit feedback for Startup (Student only)
router.post('/:id/student-feedback', auth, async (req, res) => {
    try {
        if (req.user.role !== 'student') {
            return res.status(403).json({ message: 'Only students can submit feedback for startups' });
        }
        const { rating, comment } = req.body;
        const application = await Application.findById(req.params.id);
        
        if (!application || application.student.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        if (application.status !== 'accepted') {
            return res.status(400).json({ message: 'You can only provide feedback for accepted applications' });
        }

        application.studentFeedback = { rating, comment };
        await application.save();
        res.json(application);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Submit feedback for Student (Startup only)
router.post('/:id/startup-feedback', auth, async (req, res) => {
    try {
        if (req.user.role !== 'startup') {
            return res.status(403).json({ message: 'Only startups can submit feedback for students' });
        }
        const { rating, comment } = req.body;
        const application = await Application.findById(req.params.id).populate('task');
        
        if (!application || application.task.startup.toString() !== req.user.id) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        if (application.status !== 'accepted') {
            return res.status(400).json({ message: 'You can only provide feedback for accepted students' });
        }

        application.startupFeedback = { rating, comment };
        await application.save();
        res.json(application);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
