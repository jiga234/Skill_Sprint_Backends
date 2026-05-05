const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { 
        type: String, 
        enum: ['pending', 'accepted', 'rejected'], 
        default: 'pending' 
    },
    proposal: { type: String },
    
    // Feedback System (New)
    studentFeedback: {
        rating: { type: Number, min: 1, max: 5 },
        comment: { type: String }
    },
    startupFeedback: {
        rating: { type: Number, min: 1, max: 5 },
        comment: { type: String }
    },

    appliedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Application', applicationSchema);
