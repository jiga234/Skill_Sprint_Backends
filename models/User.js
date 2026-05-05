const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['student', 'startup', 'admin'], default: 'student' },
    
    // Professional Profile
    bio: { type: String },
    skills: [String],
    githubLink: { type: String },
    portfolioLink: { type: String },
    
    // Contact & Logistics (New)
    phone: { type: String },
    address: { type: String },
    
    // Payment Details (New)
    paymentDetails: {
        upiId: { type: String },
        bankName: { type: String },
        accountNumber: { type: String },
        ifscCode: { type: String }
    },

    isVerified: { type: Boolean, default: false },
    savedTasks: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);
