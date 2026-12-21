import { connectDB } from '../config/db.js';
import { validateEnv } from '../config/env.js';
import { getAuth } from '../config/betterAuth.js';
import { User } from '../modules/user/user.model.js';
import { Crop } from '../modules/crop/crop.model.js';
import { Batch } from '../modules/batch/batch.model.js';
import { Order } from '../modules/order/order.model.js';
import { Payment } from '../modules/payment/payment.model.js';

function daysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(10, 0, 0, 0);
  return d;
}

async function ensureAuthUser({ name, email, password, role, phone, district, address, farmName = '', isVerified = false }) {
  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = role;
    existing.isVerified = isVerified;
    if (farmName) existing.farmName = farmName;
    if (phone) existing.phone = phone;
    if (district) existing.district = district;
    if (address) existing.address = address;
    await existing.save();
    return existing;
  }

  const auth = getAuth();
  await auth.api.signUpEmail({
    body: {
      name,
      email,
      password,
      role: role === 'operator' ? 'operator' : 'user',
      phone,
      district,
      address,
      farmName,
    },
  });

  const created = await User.findOne({ email });
  created.role = role;
  created.isVerified = isVerified;
  await created.save();
  return created;
}

async function seed() {
  validateEnv();
  await connectDB();
  console.log('Connected to MongoDB for seeding...');

  const admin = await ensureAuthUser({
    name: 'KrishiHaat Admin',
    email: 'admin@krishihaat.com',
    password: 'Admin1234',
    role: 'admin',
    phone: '01711000001',
    district: 'Dhaka',
    address: 'Banani, Dhaka',
    isVerified: true,
  });

  const op1 = await ensureAuthUser({
    name: 'Rahim Uddin',
    email: 'rahim@farm.com',
    password: 'Farm1234',
    role: 'operator',
    phone: '01711000002',
    district: 'Rajshahi',
    address: 'Godagari, Rajshahi',
    farmName: 'Barind Mango Growers',
    isVerified: true,
  });

  const op2 = await ensureAuthUser({
    name: 'Karim Mia',
    email: 'karim@farm.com',
    password: 'Farm1234',
    role: 'operator',
    phone: '01711000003',
    district: 'Dinajpur',
    address: 'Birol, Dinajpur',
    farmName: 'North Bengal Agro Co-op',
    isVerified: true,
  });

  const buyer = await ensureAuthUser({
    name: 'Nusrat Jahan',
    email: 'buyer@krishihaat.com',
    password: 'Buyer1234',
    role: 'user',
    phone: '01711000004',
    district: 'Dhaka',
    address: 'House 14, Road 7, Dhanmondi, Dhaka',
    isVerified: false,
  });

  console.log(`Seeded users: admin=${admin.email}, op1=${op1.email}, op2=${op2.email}, buyer=${buyer.email}`);

  const cropDefs = [
    { name: 'Himsagar Mango', category: 'Fruit', season: 'May to July', image: 'https://images.unsplash.com/photo-1553279768-865429fa0078?w=800', description: 'Sweet, fiberless GI-certified mango from Rajshahi and Chapainawabganj.' },
    { name: 'Bombay Lychee', category: 'Fruit', season: 'May to June', image: 'https://images.unsplash.com/photo-1674041533747-17ad0049acd1?q=80&w=1255&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Juicy red-skinned lychee grown in Dinajpur orchards.' },
    { name: 'Chinigura Rice', category: 'Rice & Grain', season: 'November to January', image: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=800', description: 'Aromatic short-grain rice ideal for polao and festive dishes.' },
    { name: 'Sundarbans Honey', category: 'Honey & Dairy', season: 'April to June', image: 'https://images.unsplash.com/photo-1692624569166-675f068a059b?q=80&w=688&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Raw wildflower honey harvested by traditional mawalis.' },
    { name: 'Padma Hilsa', category: 'Fish', season: 'July to October', image: 'https://plus.unsplash.com/premium_photo-1661936371108-6765cb65b4d6?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Fresh river hilsa caught from the Padma and packed on ice.' },
    { name: 'Bogura Chili', category: 'Spice', season: 'January to April', image: 'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?w=800', description: 'Sun-dried vibrant red chilies known for balanced heat and aroma.' },
    { name: 'Natore Malbhog Banana', category: 'Fruit', season: 'Year-round', image: 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=800', description: 'Naturally ripened sweet bananas from Natore.' },
    { name: 'Lal Shak', category: 'Vegetable', season: 'October to March', image: 'https://images.unsplash.com/photo-1652712088399-1ff112ec61e5?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Pesticide-free red amaranth greens harvested at dawn.' },
    { name: 'Madhupur Pineapple', category: 'Fruit', season: 'June to August', image: 'https://plus.unsplash.com/premium_photo-1661317266614-921b2ac1a846?q=80&w=880&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Sweet, juicy honey pineapple grown in Tangail hill tracts.' },
    { name: 'Munshiganj Potato', category: 'Vegetable', season: 'December to March', image: 'https://images.unsplash.com/photo-1683543124235-400a2b31cc73?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Farm-fresh winter potatoes cured and graded in jute sacks.' },
    { name: 'Kushtia Turmeric', category: 'Spice', season: 'January to April', image: 'https://plus.unsplash.com/premium_photo-1726862790171-0d6208559224?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'High-curcumin sun-dried turmeric roots stone-ground fresh.' },
    { name: 'Rangpur Ginger', category: 'Spice', season: 'November to February', image: 'https://plus.unsplash.com/premium_photo-1675364893053-180a3c6e0119?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Aromatic low-fiber ginger dug fresh from sandy loam soil.' },
    { name: 'Sreemangal Black Tea', category: 'Spice', season: 'Year-round', image: 'https://images.unsplash.com/photo-1433891248364-3ce993ff0e92?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3DL', description: 'Whole-leaf CTC garden tea packed straight from Sylhet hills.' },
    { name: 'Red Amaranth', category: 'Vegetable', season: 'October to March', image: 'https://images.unsplash.com/photo-1707225405427-028ad1870efb?q=80&w=1171&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D', description: 'Tender crimson leafy greens harvested at first light.' },
  ];

  const cropMap = {};
  for (const def of cropDefs) {
    const { image, ...rest } = def;
    const crop = await Crop.findOneAndUpdate(
      { name: def.name },
      {
        $setOnInsert: rest,
        $set: { image },
      },
      { upsert: true, new: true }
    );
    cropMap[def.name] = crop;
  }
  console.log(`Seeded ${Object.keys(cropMap).length} crops.`);

  const batchDefs = [
    { crop: 'Himsagar Mango', op: op1, title: 'Rajshahi Himsagar Mango — First Pick', district: 'Rajshahi', days: 18, totalKg: 1000, availableKg: 720, pricePerKg: 120, minOrderKg: 5, deliveryCharge: 80, status: 'open', description: 'Tree-ripened carbide-free Himsagar mangoes packed in ventilated crates.' },
    { crop: 'Himsagar Mango', op: op1, title: 'Chapainawabganj Orchard Himsagar', district: 'Chapainawabganj', days: 24, totalKg: 600, availableKg: 600, pricePerKg: 135, minOrderKg: 5, deliveryCharge: 90, status: 'open', description: 'Late-morning harvest directly from 30-year-old family orchard trees.' },
    { crop: 'Bombay Lychee', op: op2, title: 'Dinajpur Birol Bombay Lychee', district: 'Dinajpur', days: 12, totalKg: 400, availableKg: 250, pricePerKg: 220, minOrderKg: 2, deliveryCharge: 100, status: 'open', description: 'Hand-picked in clusters with green leaves to lock in sweetness.' },
    { crop: 'Chinigura Rice', op: op2, title: 'Fresh Milled Dinajpur Chinigura', district: 'Dinajpur', days: 15, totalKg: 1500, availableKg: 1100, pricePerKg: 145, minOrderKg: 5, deliveryCharge: 70, status: 'open', description: 'Unpolished aromatic rice packed in breathable jute sacks.' },
    { crop: 'Sundarbans Honey', op: op1, title: 'Raw Khalisha Flower Honey', district: 'Satkhira', days: 20, totalKg: 200, availableKg: 140, pricePerKg: 950, minOrderKg: 1, deliveryCharge: 100, status: 'open', description: 'Unfiltered raw honey sealed in food-grade glass jars.' },
    { crop: 'Padma Hilsa', op: op1, title: 'Mawa Ghat Padma Hilsa (1kg+)', district: 'Munshiganj', days: 10, totalKg: 120, availableKg: 80, pricePerKg: 1650, minOrderKg: 1, deliveryCharge: 120, status: 'open', description: 'Fresh morning catch iced immediately for same-day Dhaka delivery.' },
    { crop: 'Bogura Chili', op: op2, title: 'Sun-Dried Bogura Red Chili', district: 'Bogura', days: 28, totalKg: 300, availableKg: 240, pricePerKg: 380, minOrderKg: 2, deliveryCharge: 60, status: 'open', description: 'Sorted whole dried chilies with deep natural color.' },
    { crop: 'Natore Malbhog Banana', op: op1, title: 'Natore Chemical-Free Malbhog', district: 'Natore', days: 14, totalKg: 500, availableKg: 390, pricePerKg: 75, minOrderKg: 5, deliveryCharge: 60, status: 'open', description: 'Naturally ripened bunches cushioned in banana leaf padding.' },
    { crop: 'Lal Shak', op: op2, title: 'Organic Dawn-Cut Lal Shak', district: 'Bogura', days: 9, totalKg: 180, availableKg: 0, pricePerKg: 45, minOrderKg: 3, deliveryCharge: 50, status: 'open', description: 'Sold out morning batch — grown without synthetic pesticides.' },
    { crop: 'Himsagar Mango', op: op1, title: 'Rajshahi Early Himsagar (Dispatched)', district: 'Rajshahi', days: 2, totalKg: 500, availableKg: 200, pricePerKg: 115, minOrderKg: 5, deliveryCharge: 80, status: 'dispatched', description: 'Already harvested and on the refrigerated truck to Dhaka.' },
    { crop: 'Chinigura Rice', op: op2, title: 'New Season Chinigura (Delivered)', district: 'Dinajpur', days: -5, totalKg: 800, availableKg: 300, pricePerKg: 140, minOrderKg: 5, deliveryCharge: 70, status: 'delivered', description: 'Completed harvest batch delivered to Dhaka buyers.' },
    { crop: 'Bombay Lychee', op: op2, title: 'Dinajpur Express Lychee (Delivered)', district: 'Dinajpur', days: -3, totalKg: 250, availableKg: 50, pricePerKg: 210, minOrderKg: 2, deliveryCharge: 90, status: 'delivered', description: 'Delivered fresh to pre-order customers.' },
    // Extra 6 open batches for real server-side pagination (15 open total -> 2 pages at limit=9)
    { crop: 'Madhupur Pineapple', op: op1, title: 'Madhupur Honey Queen Pineapple', district: 'Tangail', days: 16, totalKg: 450, availableKg: 310, pricePerKg: 95, minOrderKg: 3, deliveryCharge: 75, status: 'open', description: 'Sun-sweetened Madhupur pineapples harvested firm for safe transport.' },
    { crop: 'Munshiganj Potato', op: op2, title: 'Munshiganj Winter Diamond Potato', district: 'Munshiganj', days: 22, totalKg: 2000, availableKg: 1450, pricePerKg: 38, minOrderKg: 10, deliveryCharge: 70, status: 'open', description: 'Freshly lifted winter harvest potatoes graded for kitchen storage.' },
    { crop: 'Kushtia Turmeric', op: op2, title: 'Sun-Cured Kushtia Turmeric', district: 'Kushtia', days: 25, totalKg: 220, availableKg: 165, pricePerKg: 310, minOrderKg: 1, deliveryCharge: 60, status: 'open', description: 'Deep-golden whole & crushed turmeric dried on woven bamboo mats.' },
    { crop: 'Rangpur Ginger', op: op2, title: 'Rangpur Fresh Farm Ginger', district: 'Rangpur', days: 19, totalKg: 300, availableKg: 215, pricePerKg: 240, minOrderKg: 2, deliveryCharge: 65, status: 'open', description: 'Aromatic freshly dug ginger rinsed and packed in breathable crates.' },
    { crop: 'Sreemangal Black Tea', op: op1, title: 'Sreemangal Estate Loose Leaf Tea', district: 'Sylhet', days: 30, totalKg: 150, availableKg: 110, pricePerKg: 520, minOrderKg: 1, deliveryCharge: 60, status: 'open', description: 'Rich malty Sylhet garden tea sealed immediately after sorting.' },
    { crop: 'Red Amaranth', op: op2, title: 'Bogura Dawn-Picked Red Amaranth', district: 'Bogura', days: 11, totalKg: 160, availableKg: 120, pricePerKg: 50, minOrderKg: 2, deliveryCharge: 50, status: 'open', description: 'Bright red leafy amaranth cut before sunrise for crisp delivery.' },
  ];

  const batches = [];
  for (const def of batchDefs) {
    const crop = cropMap[def.crop];
    const batch = await Batch.findOneAndUpdate(
      { title: def.title },
      {
        $setOnInsert: {
          cropId: crop._id,
          cropName: crop.name,
          category: crop.category,
          title: def.title,
          description: def.description,
          district: def.district,
          harvestDate: daysFromNow(def.days),
          totalKg: def.totalKg,
          availableKg: def.availableKg,
          pricePerKg: def.pricePerKg,
          minOrderKg: def.minOrderKg,
          deliveryCharge: def.deliveryCharge,
          status: def.status,
          operatorName: def.op.name,
          operatorEmail: def.op.email,
          farmName: def.op.farmName,
        },
        $set: { image: crop.image },
      },
      { upsert: true, new: true }
    );
    batches.push(batch);
  }
  console.log(`Seeded ${batches.length} batches.`);

  const seedOrders = [
    { batch: batches[0], tranId: 'SEED-KH-1001', quantityKg: 10, status: 'confirmed', paymentStatus: 'paid', cardType: 'bKash', review: null },
    { batch: batches[9], tranId: 'SEED-KH-1002', quantityKg: 15, status: 'dispatched', paymentStatus: 'paid', cardType: 'VISA', review: null },
    {
      batch: batches[10],
      tranId: 'SEED-KH-1003',
      quantityKg: 20,
      status: 'delivered',
      paymentStatus: 'paid',
      cardType: 'bKash',
      review: { rating: 5, comment: 'Incredible aroma and spotless packing straight from Dinajpur!', createdAt: new Date() },
    },
    {
      batch: batches[11],
      tranId: 'SEED-KH-1004',
      quantityKg: 5,
      status: 'delivered',
      paymentStatus: 'paid',
      cardType: 'Nagad',
      review: { rating: 4, comment: 'Very fresh and sweet lychees, arrived right on schedule.', createdAt: new Date() },
    },
  ];

  for (const s of seedOrders) {
    const totalAmount = s.quantityKg * s.batch.pricePerKg + s.batch.deliveryCharge;
    const order = await Order.findOneAndUpdate(
      { tranId: s.tranId },
      {
        $setOnInsert: {
          batchId: s.batch._id,
          batchTitle: s.batch.title,
          cropName: s.batch.cropName,
          harvestDate: s.batch.harvestDate,
          operatorEmail: s.batch.operatorEmail,
          farmName: s.batch.farmName,
          buyerName: buyer.name,
          buyerEmail: buyer.email,
          buyerPhone: buyer.phone,
          deliveryAddress: buyer.address,
          deliveryDistrict: buyer.district,
          quantityKg: s.quantityKg,
          pricePerKg: s.batch.pricePerKg,
          deliveryCharge: s.batch.deliveryCharge,
          totalAmount,
          status: s.status,
          paymentStatus: s.paymentStatus,
          tranId: s.tranId,
          review: s.review,
        },
        $set: { image: s.batch.image },
      },
      { upsert: true, new: true }
    );

    await Payment.findOneAndUpdate(
      { tranId: s.tranId, status: 'VALID' },
      {
        $setOnInsert: {
          orderId: order._id,
          batchId: s.batch._id,
          tranId: s.tranId,
          valId: `VAL-${s.tranId}`,
          amount: totalAmount,
          currency: 'BDT',
          status: 'VALID',
          cardType: s.cardType,
          buyerEmail: buyer.email,
          operatorEmail: s.batch.operatorEmail,
          cropName: s.batch.cropName,
        },
      },
      { upsert: true, new: true }
    );

    if (s.review) {
      await Batch.findByIdAndUpdate(s.batch._id, {
        averageRating: s.review.rating,
        reviewCount: 1,
      });
    }
  }

  console.log('Seeded 4 orders and VALID payments. Done!');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});