const mongoose = require('mongoose');
const Task = require('./models/Task');
const User = require('./models/User');
require('dotenv').config();

const sampleTasks = [
    {
        title: "UI/UX Design for SaaS Dashboard",
        description: "Redesign the analytics dashboard for our AI platform.",
        category: "Design",
        stipend: "$150",
        duration: "1 week",
        status: "open"
    },
    {
        title: "React.js Bug Fixing Sprint",
        description: "Help us squash bugs in our production React application.",
        category: "Development",
        stipend: "$200",
        duration: "4 days",
        status: "open"
    },
    {
        title: "Content Strategy for Web3 App",
        description: "Write engaging content for our new DeFi protocol.",
        category: "Marketing",
        stipend: "$100",
        duration: "2 weeks",
        status: "open"
    }
];

const seedDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/skillsprint');
        console.log("Connected to MongoDB for seeding...");

        // Clear existing tasks
        await Task.deleteMany({});
        
        // Create a mock startup user if none exists
        let startup = await User.findOne({ role: 'startup' });
        if (!startup) {
            startup = new User({
                name: "Alpha Startups",
                email: "admin@alpha.com",
                password: "password123", // Should be hashed in production
                role: "startup"
            });
            await startup.save();
        }

        const tasksWithStartup = sampleTasks.map(task => ({
            ...task,
            startup: startup._id
        }));

        await Task.insertMany(tasksWithStartup);
        console.log("Database seeded successfully!");
        process.exit();
    } catch (err) {
        console.error("Error seeding database:", err);
        process.exit(1);
    }
};

seedDB();
