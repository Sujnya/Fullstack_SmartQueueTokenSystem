import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Counter from '../models/Counter.js';
import QueueSession from '../models/QueueSession.js';
import Service from '../models/Service.js';
import ServiceCenter from '../models/ServiceCenter.js';
import Token from '../models/Token.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import ActivityLog from '../models/ActivityLog.js';

const seedData = async () => {
  await connectDB();

  console.log('Clearing existing database collections...');
  await Promise.all([
    ActivityLog.deleteMany({}),
    Notification.deleteMany({}),
    Token.deleteMany({}),
    QueueSession.deleteMany({}),
    Counter.deleteMany({}),
    Service.deleteMany({}),
    ServiceCenter.deleteMany({}),
    User.deleteMany({}),
  ]);

  console.log('Creating users...');
  const admin = await User.create({
    name: 'System Administrator',
    email: 'admin@smartqueue.com',
    password: 'Password123!',
    phone: '+91-9876500001',
    role: 'admin',
    isPriorityEligible: true,
  });

  const operator1 = await User.create({
    name: 'Dr. Priya Sharma (Operator)',
    email: 'operator1@smartqueue.com',
    password: 'Password123!',
    phone: '+91-9876500002',
    role: 'operator',
  });

  const operator2 = await User.create({
    name: 'Rahul Verma (Operator)',
    email: 'operator2@smartqueue.com',
    password: 'Password123!',
    phone: '+91-9876500003',
    role: 'operator',
  });

  const operator3 = await User.create({
    name: 'Ananya Iyer (Operator)',
    email: 'operator3@smartqueue.com',
    password: 'Password123!',
    phone: '+91-9876500004',
    role: 'operator',
  });

  await User.create([
    {
      name: 'Aarav Patel',
      email: 'customer@smartqueue.com',
      password: 'Password123!',
      phone: '+91-9876500010',
      role: 'customer',
      isPriorityEligible: false,
    },
    {
      name: 'Meera Nair (Priority)',
      email: 'priority@smartqueue.com',
      password: 'Password123!',
      phone: '+91-9876500011',
      role: 'customer',
      isPriorityEligible: true,
      priorityCategory: 'senior_citizen',
    },
  ]);

  console.log('Creating service centers...');
  const [hospital, bank, college, govOffice] = await ServiceCenter.create([
    {
      name: 'City Care Multi-Specialty Hospital',
      code: 'CCMH',
      type: 'hospital',
      description: '24/7 outpatient consultations, diagnostics, and pharmacy services.',
      address: '42 Healthcare Avenue, Sector 14',
      city: 'Bengaluru',
      phone: '+91-80-44556600',
      email: 'desk@citycarehospital.org',
      openingTime: '08:00',
      closingTime: '20:00',
      createdBy: admin._id,
    },
    {
      name: 'National Trust Bank - Main Branch',
      code: 'NTBM',
      type: 'bank',
      description: 'Retail banking, loan advisory, account opening, and teller services.',
      address: '108 MG Road, Financial District',
      city: 'Bengaluru',
      phone: '+91-80-22334455',
      email: 'branch@nationaltrustbank.in',
      openingTime: '09:30',
      closingTime: '16:30',
      createdBy: admin._id,
    },
    {
      name: 'Apex Institute of Technology',
      code: 'AIT',
      type: 'college',
      description: 'Student admissions, fee desk, transcript verification, and ID cards.',
      address: '15 University Enclave',
      city: 'Pune',
      phone: '+91-20-66778899',
      email: 'registrar@apexinstitute.edu',
      openingTime: '09:00',
      closingTime: '17:00',
      createdBy: admin._id,
    },
    {
      name: 'Citizen Seva Kendra',
      code: 'CSK',
      type: 'government',
      description: 'Passport verification, citizen certificates, and municipal permits.',
      address: 'Block B, Civic Plaza',
      city: 'Hyderabad',
      phone: '+91-40-23456789',
      email: 'support@citizenseva.gov.in',
      openingTime: '09:00',
      closingTime: '17:30',
      createdBy: admin._id,
    },
  ]);

  console.log('Creating services...');
  const [opdService, labService, bankTeller, bankLoan, admissionSrv, docVerifySrv] =
    await Service.create([
      {
        serviceCenter: hospital._id,
        name: 'General OPD Consultation',
        code: 'OPD',
        description: 'General physician consultation & initial triage.',
        averageServiceMinutes: 8,
        maxDailyTokens: 250,
        priorityEnabled: true,
      },
      {
        serviceCenter: hospital._id,
        name: 'Diagnostics & Blood Lab',
        code: 'LAB',
        description: 'Sample collection, ECG, and lab report pickup.',
        averageServiceMinutes: 6,
        maxDailyTokens: 200,
        priorityEnabled: true,
      },
      {
        serviceCenter: bank._id,
        name: 'Cash Deposit & Withdrawal',
        code: 'CSH',
        description: 'Teller transactions, demand drafts, and passbook updates.',
        averageServiceMinutes: 5,
        maxDailyTokens: 300,
        priorityEnabled: true,
      },
      {
        serviceCenter: bank._id,
        name: 'Account & Loan Desk',
        code: 'LON',
        description: 'New account KYC, home/education loans, and wealth advisory.',
        averageServiceMinutes: 15,
        maxDailyTokens: 100,
        priorityEnabled: true,
      },
      {
        serviceCenter: college._id,
        name: 'Admissions & Counseling',
        code: 'ADM',
        description: 'Semester enrollment and seat allotment.',
        averageServiceMinutes: 12,
        maxDailyTokens: 150,
        priorityEnabled: true,
      },
      {
        serviceCenter: govOffice._id,
        name: 'Document & Certificate Verification',
        code: 'DOC',
        description: 'Birth, residence, and income certificate processing.',
        averageServiceMinutes: 10,
        maxDailyTokens: 200,
        priorityEnabled: true,
      },
    ]);

  console.log('Creating counters and assigning operators...');
  const [counter1, counter2, counter3] = await Counter.create([
    {
      serviceCenter: hospital._id,
      counterNumber: 'Counter 1',
      name: 'OPD Desk A',
      services: [opdService._id],
      assignedOperator: operator1._id,
      status: 'open',
    },
    {
      serviceCenter: hospital._id,
      counterNumber: 'Counter 2',
      name: 'OPD & Lab Desk B',
      services: [opdService._id, labService._id],
      assignedOperator: operator2._id,
      status: 'open',
    },
    {
      serviceCenter: bank._id,
      counterNumber: 'Counter 1',
      name: 'Express Teller 1',
      services: [bankTeller._id, bankLoan._id],
      assignedOperator: operator3._id,
      status: 'open',
    },
    {
      serviceCenter: college._id,
      counterNumber: 'Counter 1',
      name: 'Registrar Desk 1',
      services: [admissionSrv._id],
      status: 'open',
    },
    {
      serviceCenter: govOffice._id,
      counterNumber: 'Counter 1',
      name: 'Citizen Window 1',
      services: [docVerifySrv._id],
      status: 'open',
    },
  ]);

  await Promise.all([
    User.findByIdAndUpdate(operator1._id, {
      assignedServiceCenter: hospital._id,
      assignedCounter: counter1._id,
    }),
    User.findByIdAndUpdate(operator2._id, {
      assignedServiceCenter: hospital._id,
      assignedCounter: counter2._id,
    }),
    User.findByIdAndUpdate(operator3._id, {
      assignedServiceCenter: bank._id,
      assignedCounter: counter3._id,
    }),
  ]);

  console.log('Database seeded successfully!');
  console.log('--- Demo Credentials ---');
  console.log('Admin:     admin@smartqueue.com / Password123!');
  console.log('Operator1: operator1@smartqueue.com / Password123!');
  console.log('Operator2: operator2@smartqueue.com / Password123!');
  console.log('Customer:  customer@smartqueue.com / Password123!');
  console.log('Priority:  priority@smartqueue.com / Password123!');

  await mongoose.connection.close();
};

seedData().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
