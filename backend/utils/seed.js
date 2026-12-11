// Run with: npm run seed   (resets the database with demo data)
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Lead = require('../models/Lead');
const Activity = require('../models/Activity');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const { recalculate } = require('../services/intentService');

(async () => {
  await connectDB();
  await Promise.all([User, Company, Contact, Lead, Activity, Campaign, CampaignAccount, Task, Notification].map((m) => m.deleteMany({})));

  const pw = 'Password@123';
  const [admin, manager, rep1, rep2, marketing] = await User.create([
    { name: 'Admin User', email: 'admin@marketpulse.com', password: pw, role: 'admin' },
    { name: 'Sana Manager', email: 'manager@marketpulse.com', password: pw, role: 'sales_manager' },
    { name: 'Ravi Rep', email: 'rep@marketpulse.com', password: pw, role: 'sales_rep' },
    { name: 'Neha Rep', email: 'rep2@marketpulse.com', password: pw, role: 'sales_rep' },
    { name: 'Mira Marketing', email: 'marketing@marketpulse.com', password: pw, role: 'marketing_manager' },
  ]);

  const rows = [
    ['ABC Jewellery', 'abcjewellery.in', 'Jewellery', 'Mumbai, India', 180, 90000000, 'Medium', rep1],
    ['Royal Gems & Co', 'royalgems.in', 'Jewellery', 'Jaipur, India', 420, 250000000, 'Large', rep1],
    ['Sparkle Wholesalers', 'sparklewholesale.in', 'Jewellery', 'Surat, India', 60, 40000000, 'Medium', rep2],
    ['Gold Leaf Retail', 'goldleaf.in', 'Jewellery', 'Delhi, India', 25, 12000000, 'Small', rep2],
    ['Heritage Ornaments', 'heritageornaments.in', 'Jewellery', 'Kolkata, India', 310, 180000000, 'Large', rep1],
    ['Diamond Dynasty', 'diamonddynasty.ae', 'Jewellery', 'Dubai, UAE', 95, 120000000, 'Medium', rep2],
    ['TimeKeepers Watches', 'timekeepers.in', 'Watches', 'Bengaluru, India', 70, 55000000, 'Medium', rep1],
    ['Silverline Crafts', 'silverline.in', 'Handicrafts', 'Udaipur, India', 18, 6000000, 'Small', rep2],
    ['Urban Textiles', 'urbantextiles.in', 'Textiles', 'Ahmedabad, India', 520, 410000000, 'Large', rep1],
    ['Pearl Harbour Traders', 'pearlharbour.com', 'Jewellery', 'Hyderabad, India', 140, 75000000, 'Medium', null],
  ];
  const companies = await Company.create(
    rows.map(([name, website, industry, location, employeeCount, annualRevenue, size, rep]) => ({
      name, website: `https://${website}`, industry, location, employeeCount, annualRevenue, size,
      assignedTo: rep ? rep._id : null, createdBy: admin._id,
    }))
  );

  const people = [
    ['Rahul', 'Sharma', 'CEO'], ['Amit', 'Verma', 'Marketing Manager'], ['Priya', 'Patel', 'IT Manager'],
  ];
  for (const co of companies) {
    await Contact.create(
      people.map(([firstName, lastName, designation], i) => ({
        firstName, lastName, designation, company: co._id, createdBy: admin._id,
        email: `${firstName}.${lastName}${i}@${co.website.replace('https://', '')}`.toLowerCase(),
        phone: `+91 98${Math.floor(10000000 + Math.random() * 89999999)}`,
      }))
    );
  }

  // Activities -> scores
  const sample = (co, i, types) =>
    types.map((t, j) => ({
      company: co._id, eventType: t, page: `/${t.split('_')[0]}`, sessionId: `seed-${co._id}-${i}`,
      eventId: `seed-${co._id}-${t}-${j}`, timestamp: new Date(Date.now() - (j + i) * 36e5),
    }));
  const plans = [
    ['homepage_visit', 'product_page_visit', 'pricing_page_visit', 'brochure_download', 'contact_form_submission'], // 80
    ['homepage_visit', 'product_page_visit', 'pricing_page_visit', 'brochure_download', 'contact_form_submission', 'repeated_visit'], // 90
    ['homepage_visit', 'product_page_visit', 'pricing_page_visit', 'brochure_download'], // 50
    ['homepage_visit'], // 5
    ['homepage_visit', 'product_page_visit', 'pricing_page_visit', 'repeated_visit', 'brochure_download', 'contact_form_submission'], // 90
    ['homepage_visit', 'pricing_page_visit', 'brochure_download'], // 40
  ];
  for (let i = 0; i < plans.length; i++) {
    await Activity.insertMany(sample(companies[i], i, plans[i]));
    await recalculate(companies[i]._id);
  }

  // Leads
  const statuses = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost', 'Converted', 'Qualified', 'New'];
  const leads = [];
  for (let i = 0; i < 10; i++) {
    const co = companies[i];
    const contact = await Contact.findOne({ company: co._id });
    const created = new Date();
    created.setMonth(created.getMonth() - (i % 6));
    leads.push({
      title: `${co.name} - ERP Software`, company: co._id, contact: contact._id, assignedTo: co.assignedTo,
      status: statuses[i], value: 200000 + i * 150000, createdBy: manager._id, createdAt: created,
      convertedAt: statuses[i] === 'Converted' ? new Date() : null,
      notes: [{ text: 'Initial discovery call completed.', author: manager._id }],
    });
  }
  await Lead.insertMany(leads);
  await Company.updateMany({ _id: { $in: [companies[5]._id, companies[7]._id] } }, { status: 'Customer' });

  // Campaign
  const campaign = await Campaign.create({
    name: 'Jewellery ERP Push', description: 'Promote Jewellery ERP to medium and large Indian jewellers.',
    targetIndustry: 'Jewellery', targetLocation: 'India', targetSizes: ['Medium', 'Large'], minIntentScore: 60,
    goalConversions: 2, startDate: new Date(), endDate: new Date(Date.now() + 30 * 864e5), status: 'Active', createdBy: marketing._id,
  });
  const targets = await Company.find({ industry: 'Jewellery', location: /India/i, size: { $in: ['Medium', 'Large'] }, intentScore: { $gte: 60 } });
  await CampaignAccount.insertMany(targets.map((c) => ({ campaign: campaign._id, company: c._id, addedBy: marketing._id })));

  // Tasks
  await Task.create([
    { title: 'Call ABC Jewellery CEO', assignedTo: rep1._id, createdBy: manager._id, company: companies[0]._id, dueDate: new Date(Date.now() + 864e5) },
    { title: 'Send proposal to Royal Gems', assignedTo: rep1._id, createdBy: manager._id, company: companies[1]._id, dueDate: new Date(Date.now() + 3 * 864e5), status: 'In Progress' },
    { title: 'Demo for Sparkle Wholesalers', assignedTo: rep2._id, createdBy: manager._id, company: companies[2]._id, dueDate: new Date(Date.now() - 864e5) },
  ]);

  console.log('\nSeed complete. Login with (password for all: Password@123):');
  console.log('  admin@marketpulse.com | manager@marketpulse.com | rep@marketpulse.com | rep2@marketpulse.com | marketing@marketpulse.com\n');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
