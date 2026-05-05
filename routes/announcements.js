const express = require('express');
const router = express.Router();
const Announcement = require('../models/Announcement');
const auth = require('../middleware/auth');

// Get announcements for current user
router.get('/', auth, async (req, res) => {
    try {
        const userRole = req.user.role;
        // Find announcements that target 'all' OR the user's specific role
        const announcements = await Announcement.find({
            target: { $in: ['all', userRole] }
        }).sort({ createdAt: -1 });
        
        res.json(announcements);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
