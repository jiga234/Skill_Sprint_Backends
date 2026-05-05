const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    startup: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issueDate: { type: Date, default: Date.now },
    certificateId: { type: String, unique: true, required: true },
    skillsVerified: [String]
});

module.exports = mongoose.model('Certificate', certificateSchema);
