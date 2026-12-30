const { v4: uuidv4 } = require('uuid');

function daysAgoIso(days, hour = 11, minute = 30) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function createSeedData() {
  const categories = [
    { id: 'cat-1', name: 'Silk Sarees', description: 'Kanchipuram, Soft Silk & Bridal Sarees (DEMO)', hsnDefault: '5007', gstDefault: 5 },
    { id: 'cat-2', name: 'Cotton & Printed Sarees', description: 'Daily wear cotton & printed sarees (DEMO)', hsnDefault: '5208', gstDefault: 5 },
    { id: 'cat-3', name: 'Chudi & Salwar', description: 'Chudi materials, Anarkali & Readymade Salwar sets (DEMO)', hsnDefault: '6204', gstDefault: 12 },
    { id: 'cat-4', name: 'Kurtis & Leggings', description: 'Designer kurtis and stretch leggings (DEMO)', hsnDefault: '6206', gstDefault: 12 },
    { id: 'cat-5', name: 'Menswear', description: 'Formal shirts, pants, T-shirts & Dhotis (DEMO)', hsnDefault: '6205', gstDefault: 12 },
    { id: 'cat-6', name: 'Kids & Nightwear', description: 'Kids frocks and comfortable nightwear (DEMO)', hsnDefault: '6209', gstDefault: 5 },
  ];

  const rawProducts = [
    { name: 'Kanchipuram Pure Zari Silk Saree', category: 'Silk Sarees', brand: 'Inba Heritage (Demo)', size: '6.2m', colour: 'Crimson Red', material: 'Pure Mulberry Silk', designNumber: 'KSS-101', sku: 'INB-KSS-101', barcode: '890100100101', purchasePrice: 6800, sellingPrice: 9500, mrp: 10990, discount: 5, hsn: '5007', gstRate: 5, stock: 8, trackPhysical: true },
    { name: 'Kanchipuram Temple Border Silk Saree', category: 'Silk Sarees', brand: 'Inba Heritage (Demo)', size: '6.2m', colour: 'Royal Blue', material: 'Pure Silk', designNumber: 'KSS-102', sku: 'INB-KSS-102', barcode: '890100100102', purchasePrice: 8200, sellingPrice: 11500, mrp: 12990, discount: 0, hsn: '5007', gstRate: 5, stock: 5, trackPhysical: true },
    { name: 'Soft Silk Copper Zari Saree', category: 'Silk Sarees', brand: 'Kanchi Looms (Demo)', size: '6.2m', colour: 'Emerald Green', material: 'Soft Silk', designNumber: 'SSS-201', sku: 'INB-SSS-201', barcode: '890100100201', purchasePrice: 3200, sellingPrice: 4650, mrp: 5200, discount: 5, hsn: '5007', gstRate: 5, stock: 14, trackPhysical: false },
    { name: 'Soft Silk Pastel Bridal Saree', category: 'Silk Sarees', brand: 'Kanchi Looms (Demo)', size: '6.2m', colour: 'Peach Pink', material: 'Soft Silk', designNumber: 'SSS-202', sku: 'INB-SSS-202', barcode: '890100100202', purchasePrice: 3800, sellingPrice: 5400, mrp: 5990, discount: 0, hsn: '5007', gstRate: 5, stock: 10, trackPhysical: false },
    { name: 'Chettinad Pure Cotton Saree', category: 'Cotton & Printed Sarees', brand: 'Madurai Weaves (Demo)', size: '5.5m', colour: 'Mustard Yellow', material: '100% Cotton', designNumber: 'CTS-301', sku: 'INB-CTS-301', barcode: '890100100301', purchasePrice: 750, sellingPrice: 1150, mrp: 1350, discount: 0, hsn: '5208', gstRate: 5, stock: 26, trackPhysical: false },
    { name: 'Coimbatore Mercerized Cotton Saree', category: 'Cotton & Printed Sarees', brand: 'Kovai Tex (Demo)', size: '5.5m', colour: 'Teal Blue', material: 'Mercerized Cotton', designNumber: 'CTS-302', sku: 'INB-CTS-302', barcode: '890100100302', purchasePrice: 920, sellingPrice: 1390, mrp: 1590, discount: 5, hsn: '5208', gstRate: 5, stock: 18, trackPhysical: false },
    { name: 'Floral Digital Printed Saree', category: 'Cotton & Printed Sarees', brand: 'Surat Prints (Demo)', size: '6.0m', colour: 'Lavender', material: 'Georgette', designNumber: 'PRS-303', sku: 'INB-PRS-303', barcode: '890100100303', purchasePrice: 540, sellingPrice: 850, mrp: 990, discount: 0, hsn: '5407', gstRate: 5, stock: 32, trackPhysical: false },
    { name: 'Kalamkari Printed Cotton Saree', category: 'Cotton & Printed Sarees', brand: 'Madurai Weaves (Demo)', size: '5.5m', colour: 'Maroon', material: 'Cotton', designNumber: 'PRS-304', sku: 'INB-PRS-304', barcode: '890100100304', purchasePrice: 680, sellingPrice: 1050, mrp: 1200, discount: 0, hsn: '5208', gstRate: 5, stock: 4, trackPhysical: false },
    { name: 'Unstitched Cotton Chudi Material', category: 'Chudi & Salwar', brand: 'Inba Ethnic (Demo)', size: 'Free Size', colour: 'Sky Blue', material: 'Pure Cotton', designNumber: 'CHM-401', sku: 'INB-CHM-401', barcode: '890100100401', purchasePrice: 620, sellingPrice: 950, mrp: 1100, discount: 0, hsn: '6204', gstRate: 12, stock: 22, trackPhysical: false },
    { name: 'Banarasi Silk Chudi Material', category: 'Chudi & Salwar', brand: 'Inba Ethnic (Demo)', size: 'Free Size', colour: 'Magenta', material: 'Art Silk', designNumber: 'CHM-402', sku: 'INB-CHM-402', barcode: '890100100402', purchasePrice: 1100, sellingPrice: 1650, mrp: 1890, discount: 5, hsn: '6204', gstRate: 12, stock: 12, trackPhysical: false },
    { name: 'Embroidered Anarkali Dress', category: 'Chudi & Salwar', brand: 'Aaradhya (Demo)', size: 'L', colour: 'Wine Red', material: 'Rayon Silk', designNumber: 'ANK-403', sku: 'INB-ANK-403', barcode: '890100100403', purchasePrice: 1450, sellingPrice: 2250, mrp: 2590, discount: 10, hsn: '6204', gstRate: 12, stock: 9, trackPhysical: false },
    { name: 'Festive Mirror Work Anarkali', category: 'Chudi & Salwar', brand: 'Aaradhya (Demo)', size: 'M', colour: 'Mint Green', material: 'Georgette', designNumber: 'ANK-404', sku: 'INB-ANK-404', barcode: '890100100404', purchasePrice: 1750, sellingPrice: 2690, mrp: 2990, discount: 0, hsn: '6204', gstRate: 12, stock: 7, trackPhysical: false },
    { name: 'Readymade Salwar Suit Set', category: 'Chudi & Salwar', brand: 'Inba Ethnic (Demo)', size: 'XL', colour: 'Navy Blue', material: 'Cotton Blend', designNumber: 'SLS-405', sku: 'INB-SLS-405', barcode: '890100100405', purchasePrice: 980, sellingPrice: 1490, mrp: 1690, discount: 0, hsn: '6204', gstRate: 12, stock: 15, trackPhysical: false },
    { name: 'Readymade Patiala Salwar Set', category: 'Chudi & Salwar', brand: 'Inba Ethnic (Demo)', size: 'L', colour: 'Mustard', material: 'Cotton', designNumber: 'SLS-406', sku: 'INB-SLS-406', barcode: '890100100406', purchasePrice: 890, sellingPrice: 1350, mrp: 1550, discount: 5, hsn: '6204', gstRate: 12, stock: 11, trackPhysical: false },
    { name: 'A-Line Printed Kurti', category: 'Kurtis & Leggings', brand: 'Vastra (Demo)', size: 'M', colour: 'Coral', material: 'Rayon', designNumber: 'KRT-501', sku: 'INB-KRT-501', barcode: '890100100501', purchasePrice: 380, sellingPrice: 599, mrp: 699, discount: 0, hsn: '6206', gstRate: 5, stock: 28, trackPhysical: false },
    { name: 'Straight Cut Office Kurti', category: 'Kurtis & Leggings', brand: 'Vastra (Demo)', size: 'L', colour: 'Olive Green', material: 'Cotton', designNumber: 'KRT-502', sku: 'INB-KRT-502', barcode: '890100100502', purchasePrice: 450, sellingPrice: 699, mrp: 799, discount: 0, hsn: '6206', gstRate: 5, stock: 24, trackPhysical: false },
    { name: 'Ankle Length Stretch Leggings', category: 'Kurtis & Leggings', brand: 'ComfortFit (Demo)', size: 'L', colour: 'Black', material: 'Cotton Lycra', designNumber: 'LEG-503', sku: 'INB-LEG-503', barcode: '890100100503', purchasePrice: 190, sellingPrice: 320, mrp: 399, discount: 0, hsn: '6104', gstRate: 5, stock: 45, trackPhysical: false },
    { name: 'Churidar Full Length Leggings', category: 'Kurtis & Leggings', brand: 'ComfortFit (Demo)', size: 'M', colour: 'Maroon', material: 'Cotton Lycra', designNumber: 'LEG-504', sku: 'INB-LEG-504', barcode: '890100100504', purchasePrice: 200, sellingPrice: 340, mrp: 420, discount: 0, hsn: '6104', gstRate: 5, stock: 3, trackPhysical: false },
    { name: 'Men\'s Formal Cotton Shirt', category: 'Menswear', brand: 'Tirupur Classic (Demo)', size: '40 (L)', colour: 'White', material: '100% Cotton', designNumber: 'MSH-601', sku: 'INB-MSH-601', barcode: '890100100601', purchasePrice: 520, sellingPrice: 850, mrp: 999, discount: 0, hsn: '6205', gstRate: 5, stock: 30, trackPhysical: false },
    { name: 'Men\'s Checked Casual Shirt', category: 'Menswear', brand: 'Tirupur Classic (Demo)', size: '42 (XL)', colour: 'Blue Check', material: 'Cotton Linen', designNumber: 'MSH-602', sku: 'INB-MSH-602', barcode: '890100100602', purchasePrice: 580, sellingPrice: 950, mrp: 1150, discount: 5, hsn: '6205', gstRate: 5, stock: 19, trackPhysical: false },
    { name: 'Men\'s Formal Pleated Pant', category: 'Menswear', brand: 'Executive (Demo)', size: '32', colour: 'Charcoal Grey', material: 'Poly Viscose', designNumber: 'MFP-603', sku: 'INB-MFP-603', barcode: '890100100603', purchasePrice: 720, sellingPrice: 1190, mrp: 1390, discount: 0, hsn: '6203', gstRate: 12, stock: 16, trackPhysical: false },
    { name: 'Men\'s Slim Fit Formal Pant', category: 'Menswear', brand: 'Executive (Demo)', size: '34', colour: 'Black', material: 'Cotton Stretch', designNumber: 'MFP-604', sku: 'INB-MFP-604', barcode: '890100100604', purchasePrice: 780, sellingPrice: 1290, mrp: 1490, discount: 0, hsn: '6203', gstRate: 12, stock: 21, trackPhysical: false },
    { name: 'Men\'s Round Neck Cotton T-Shirt', category: 'Menswear', brand: 'KnitWear (Demo)', size: 'L', colour: 'Navy Blue', material: 'Combed Cotton', designNumber: 'MTS-605', sku: 'INB-MTS-605', barcode: '890100100605', purchasePrice: 240, sellingPrice: 420, mrp: 499, discount: 0, hsn: '6109', gstRate: 5, stock: 38, trackPhysical: false },
    { name: 'Men\'s Polo Collar T-Shirt', category: 'Menswear', brand: 'KnitWear (Demo)', size: 'M', colour: 'Forest Green', material: 'Pique Cotton', designNumber: 'MTS-606', sku: 'INB-MTS-606', barcode: '890100100606', purchasePrice: 310, sellingPrice: 540, mrp: 649, discount: 0, hsn: '6105', gstRate: 5, stock: 25, trackPhysical: false },
    { name: 'Traditional White Cotton Dhoti', category: 'Menswear', brand: 'Erode Looms (Demo)', size: '4 Yards', colour: 'White / Gold Border', material: 'Pure Cotton', designNumber: 'DHT-607', sku: 'INB-DHT-607', barcode: '890100100607', purchasePrice: 320, sellingPrice: 520, mrp: 590, discount: 0, hsn: '5208', gstRate: 5, stock: 35, trackPhysical: false },
    { name: 'Velcro Pocket Cotton Dhoti', category: 'Menswear', brand: 'Erode Looms (Demo)', size: '2 Meters', colour: 'Cream / Zari', material: 'Cotton', designNumber: 'DHT-608', sku: 'INB-DHT-608', barcode: '890100100608', purchasePrice: 410, sellingPrice: 650, mrp: 750, discount: 0, hsn: '5208', gstRate: 5, stock: 18, trackPhysical: false },
    { name: 'Kids Party Wear Frock', category: 'Kids & Nightwear', brand: 'Little Star (Demo)', size: '4-5 Yrs', colour: 'Baby Pink', material: 'Net & Satin', designNumber: 'KFR-701', sku: 'INB-KFR-701', barcode: '890100100701', purchasePrice: 550, sellingPrice: 890, mrp: 1050, discount: 5, hsn: '6209', gstRate: 5, stock: 14, trackPhysical: false },
    { name: 'Kids Cotton Summer Frock', category: 'Kids & Nightwear', brand: 'Little Star (Demo)', size: '2-3 Yrs', colour: 'Yellow Floral', material: 'Soft Cotton', designNumber: 'KFR-702', sku: 'INB-KFR-702', barcode: '890100100702', purchasePrice: 280, sellingPrice: 460, mrp: 550, discount: 0, hsn: '6209', gstRate: 5, stock: 20, trackPhysical: false },
    { name: 'Women\'s Cotton Nighty', category: 'Kids & Nightwear', brand: 'DreamWear (Demo)', size: 'Free Size', colour: 'Teal Print', material: '100% Cotton', designNumber: 'NWR-703', sku: 'INB-NWR-703', barcode: '890100100703', purchasePrice: 260, sellingPrice: 450, mrp: 520, discount: 0, hsn: '6208', gstRate: 5, stock: 29, trackPhysical: false },
    { name: 'Women\'s Satin Nightwear Set', category: 'Kids & Nightwear', brand: 'DreamWear (Demo)', size: 'L', colour: 'Rose Gold', material: 'Satin Blend', designNumber: 'NWR-704', sku: 'INB-NWR-704', barcode: '890100100704', purchasePrice: 480, sellingPrice: 780, mrp: 899, discount: 0, hsn: '6208', gstRate: 5, stock: 4, trackPhysical: false },
    { name: 'Banarasi Brocade Blouse Piece', category: 'Silk Sarees', brand: 'Inba Heritage (Demo)', size: '1.0m', colour: 'Gold Zari', material: 'Brocade Silk', designNumber: 'BLP-103', sku: 'INB-BLP-103', barcode: '890100100103', purchasePrice: 220, sellingPrice: 380, mrp: 450, discount: 0, hsn: '5007', gstRate: 5, stock: 40, trackPhysical: false },
    { name: 'Men\'s Silk Wedding Shirt & Dhoti Combo', category: 'Menswear', brand: 'Erode Looms (Demo)', size: '40 (L)', colour: 'Ivory Gold', material: 'Art Silk', designNumber: 'WDC-609', sku: 'INB-WDC-609', barcode: '890100100609', purchasePrice: 1150, sellingPrice: 1790, mrp: 1990, discount: 0, hsn: '6205', gstRate: 12, stock: 6, trackPhysical: true },
  ];

  const products = rawProducts.map((p, idx) => {
    const id = `prod-${idx + 1}`;
    const physicalItems = p.trackPhysical
      ? Array.from({ length: p.stock }, (_, i) => ({
          code: `${p.sku}-ITM-${String(i + 1).padStart(3, '0')}`,
          status: 'available',
        }))
      : [];
    return {
      id,
      ...p,
      active: true,
      lowStockThreshold: 5,
      imageUrl: '',
      physicalItems,
      isDemo: true,
      createdAt: daysAgoIso(15),
    };
  });

  const customers = [
    { id: 'cust-1', name: 'Meenakshi Sundaram (Demo)', mobile: '90000 00001', email: 'meenakshi@demo.example', address: '12 Gandhi Road, Villupuram', totalPurchaseAmount: 18450, visitCount: 4 },
    { id: 'cust-2', name: 'Karthikeyan R (Demo)', mobile: '90000 00002', email: 'karthik@demo.example', address: '45 Gingee Road, Villupuram', totalPurchaseAmount: 6420, visitCount: 2 },
    { id: 'cust-3', name: 'Priyadharshini S (Demo)', mobile: '90000 00003', email: 'priya@demo.example', address: '88 Tiruvannamalai Main Rd, TN', totalPurchaseAmount: 12900, visitCount: 3 },
    { id: 'cust-4', name: 'Senthil Nathan (Demo)', mobile: '90000 00004', email: 'senthil@demo.example', address: '7 Nehru Street, Tindivanam', totalPurchaseAmount: 4850, visitCount: 2 },
    { id: 'cust-5', name: 'Lakshmi Narayanan (Demo)', mobile: '90000 00005', email: 'lakshmi@demo.example', address: '21 Anna Nagar, Villupuram', totalPurchaseAmount: 24500, visitCount: 5 },
    { id: 'cust-6', name: 'Anitha Rajendran (Demo)', mobile: '90000 00006', email: 'anitha@demo.example', address: '33 Bazaar Street, Gingee', totalPurchaseAmount: 3190, visitCount: 1 },
    { id: 'cust-7', name: 'Muruganandam P (Demo)', mobile: '90000 00007', email: 'murugan@demo.example', address: '5 Kamaraj Salai, Villupuram', totalPurchaseAmount: 7800, visitCount: 3 },
    { id: 'cust-8', name: 'Divya Bharathi (Demo)', mobile: '90000 00008', email: 'divya@demo.example', address: '19 East Pondy Road, Villupuram', totalPurchaseAmount: 5400, visitCount: 2 },
    { id: 'cust-9', name: 'Vigneshwaran K (Demo)', mobile: '90000 00009', email: 'vignesh@demo.example', address: '64 Hospital Road, Tirukoilur', totalPurchaseAmount: 2950, visitCount: 1 },
    { id: 'cust-10', name: 'Kavitha Selvam (Demo)', mobile: '90000 00010', email: 'kavitha@demo.example', address: '102 Main Road, Ulundurpet', totalPurchaseAmount: 9600, visitCount: 2 },
    { id: 'cust-11', name: 'Balasubramanian V (Demo)', mobile: '90000 00011', email: 'bala@demo.example', address: '14 Temple Street, Villupuram', totalPurchaseAmount: 4200, visitCount: 2 },
    { id: 'cust-12', name: 'Revathi Mohan (Demo)', mobile: '90000 00012', email: 'revathi@demo.example', address: '9 VOC Nagar, Villupuram', totalPurchaseAmount: 8750, visitCount: 3 },
    { id: 'cust-13', name: 'Aravind Kumar (Demo)', mobile: '90000 00013', email: 'aravind@demo.example', address: '55 Bypass Road, Villupuram', totalPurchaseAmount: 1990, visitCount: 1 },
    { id: 'cust-14', name: 'Deepika Venkatesh (Demo)', mobile: '90000 00014', email: 'deepika@demo.example', address: '28 Trichy Trunk Rd, Villupuram', totalPurchaseAmount: 11200, visitCount: 2 },
    { id: 'cust-15', name: 'Suresh Babu (Demo)', mobile: '90000 00015', email: 'suresh@demo.example', address: '3 Market Road, Panruti', totalPurchaseAmount: 3650, visitCount: 2 },
  ];

  const suppliers = [
    { id: 'sup-1', name: 'Kanchi Sri Silk Weavers Co-op (Demo)', contact: '90000 10001', address: '140 Gandhi Road, Kanchipuram, TN', outstandingAmount: 42500 },
    { id: 'sup-2', name: 'Madurai Sungudi & Cotton Mills (Demo)', contact: '90000 10002', address: '22 South Masi Street, Madurai, TN', outstandingAmount: 18200 },
    { id: 'sup-3', name: 'Tirupur Knitwear Exports (Demo)', contact: '90000 10003', address: '85 Avinashi Road, Tirupur, TN', outstandingAmount: 0 },
    { id: 'sup-4', name: 'Surat Saree & Dress Hub (Demo)', contact: '90000 10004', address: 'Ring Road Textile Market, Surat, GJ', outstandingAmount: 27800 },
    { id: 'sup-5', name: 'Erode Handloom & Dhoti Kendra (Demo)', contact: '90000 10005', address: '19 Brough Road, Erode, TN', outstandingAmount: 9500 },
  ];

  const counters = [
    { id: 'counter-1', name: 'Counter 01 – Main Billing', cashierName: 'Arjun (Demo)', status: 'active' },
    { id: 'counter-2', name: 'Counter 02 – Second Billing', cashierName: 'Priya (Demo)', status: 'active' },
    { id: 'counter-3', name: 'Counter 03 – Third Billing', cashierName: 'Karthik (Demo)', status: 'active' },
  ];

  const users = [
    { id: 'usr-1', email: 'admin@inbatextils.demo', name: 'Inba Admin (Demo)', role: 'admin', counterId: 'counter-1', counterName: 'Counter 01 – Main Billing' },
    { id: 'usr-2', email: 'counter1@inbatextils.demo', name: 'Arjun (Cashier 1)', role: 'cashier', counterId: 'counter-1', counterName: 'Counter 01 – Main Billing' },
    { id: 'usr-3', email: 'counter2@inbatextils.demo', name: 'Priya (Cashier 2)', role: 'cashier', counterId: 'counter-2', counterName: 'Counter 02 – Second Billing' },
    { id: 'usr-4', email: 'counter3@inbatextils.demo', name: 'Karthik (Cashier 3)', role: 'cashier', counterId: 'counter-3', counterName: 'Counter 03 – Third Billing' },
  ];

  // Generate 24 realistic sample invoices over the last 7 days
  const paymentMethods = ['Cash', 'UPI', 'Card', 'Split'];
  const invoices = [];
  const stockMovements = [];

  for (let i = 0; i < 24; i++) {
    const dayOffset = Math.floor(i / 4); // 0 to 5-6 days ago
    const prodA = products[i % products.length];
    const prodB = products[(i + 5) % products.length];
    const cust = customers[i % customers.length];
    const counter = counters[i % counters.length];
    const payMethod = paymentMethods[i % paymentMethods.length];

    const qtyA = 1;
    const qtyB = i % 3 === 0 ? 2 : 1;

    const lineA = prodA.sellingPrice * qtyA;
    const lineB = prodB.sellingPrice * qtyB;
    const subtotal = lineA + lineB;
    const discountAmount = i % 4 === 0 ? Math.round(subtotal * 0.05) : 0;
    const taxableValue = subtotal - discountAmount;
    const gstAmount = Math.round(taxableValue * ((prodA.gstRate || 5) / 100));
    const rawTotal = taxableValue + gstAmount;
    const grandTotal = Math.round(rawTotal);
    const roundOff = Number((grandTotal - rawTotal).toFixed(2));

    const invoiceNumber = `INT-2026-${String(i + 1).padStart(4, '0')}`;
    const createdAt = daysAgoIso(dayOffset, 10 + (i % 9), (i * 13) % 60);

    invoices.push({
      id: `inv-${i + 1}`,
      invoiceNumber,
      createdAt,
      counterId: counter.id,
      counterName: counter.name,
      cashierName: counter.cashierName,
      customerId: cust.id,
      customerName: cust.name,
      customerMobile: cust.mobile,
      items: [
        {
          productId: prodA.id,
          name: prodA.name,
          sku: prodA.sku,
          size: prodA.size,
          colour: prodA.colour,
          hsn: prodA.hsn,
          gstRate: prodA.gstRate,
          qty: qtyA,
          rate: prodA.sellingPrice,
          discount: 0,
          taxableValue: lineA,
          gstAmount: Math.round(lineA * (prodA.gstRate / 100)),
          total: lineA,
        },
        {
          productId: prodB.id,
          name: prodB.name,
          sku: prodB.sku,
          size: prodB.size,
          colour: prodB.colour,
          hsn: prodB.hsn,
          gstRate: prodB.gstRate,
          qty: qtyB,
          rate: prodB.sellingPrice,
          discount: 0,
          taxableValue: lineB,
          gstAmount: Math.round(lineB * (prodB.gstRate / 100)),
          total: lineB,
        },
      ],
      subtotal,
      discountAmount,
      taxableValue,
      cgst: Number((gstAmount / 2).toFixed(2)),
      sgst: Number((gstAmount / 2).toFixed(2)),
      igst: 0,
      gstAmount,
      roundOff,
      grandTotal,
      paymentMethod: payMethod,
      splitDetails: payMethod === 'Split' ? { cash: Math.floor(grandTotal / 2), upi: grandTotal - Math.floor(grandTotal / 2), card: 0 } : null,
      amountReceived: grandTotal,
      changeAmount: 0,
      status: 'completed',
      syncStatus: 'SYNCED',
    });

    stockMovements.push({
      id: `mov-${i + 1}`,
      productId: prodA.id,
      productName: prodA.name,
      sku: prodA.sku,
      type: 'sale',
      qtyChange: -qtyA,
      reference: invoiceNumber,
      note: `Sold at ${counter.name}`,
      createdAt,
    });
  }

  const expenses = [
    { id: 'exp-1', title: 'Shop Electricity Bill (Demo)', category: 'Utilities', amount: 4850, date: daysAgoIso(2), note: 'Monthly EB bill' },
    { id: 'exp-2', title: 'Carry Bags & Packaging (Demo)', category: 'Packaging', amount: 2200, date: daysAgoIso(4), note: '500 printed cloth bags' },
    { id: 'exp-3', title: 'Staff Tea & Refreshments (Demo)', category: 'Staff Welfare', amount: 650, date: daysAgoIso(1), note: 'Weekly refreshments' },
    { id: 'exp-4', title: 'Saree Fall & Pico Tailoring (Demo)', category: 'Alteration', amount: 1400, date: daysAgoIso(0), note: 'Customer alteration charges' },
  ];

  const purchases = [
    {
      id: 'pur-1',
      purchaseNumber: 'PUR-2026-0001',
      supplierId: 'sup-1',
      supplierName: 'Kanchi Sri Silk Weavers Co-op (Demo)',
      date: daysAgoIso(6),
      items: [{ productId: 'prod-1', productName: 'Kanchipuram Pure Zari Silk Saree', qty: 5, cost: 6800, total: 34000 }],
      totalAmount: 34000,
      paidAmount: 20000,
      status: 'partial',
    },
    {
      id: 'pur-2',
      purchaseNumber: 'PUR-2026-0002',
      supplierId: 'sup-3',
      supplierName: 'Tirupur Knitwear Exports (Demo)',
      date: daysAgoIso(3),
      items: [{ productId: 'prod-19', productName: "Men's Formal Cotton Shirt", qty: 15, cost: 520, total: 7800 }],
      totalAmount: 7800,
      paidAmount: 7800,
      status: 'paid',
    },
  ];

  const returns = [];

  const settings = {
    shopName: 'INBA TEXTILS',
    address: 'Villupuram – Tiruvannamalai Main Road, Tamil Nadu, India',
    phone: '00000 00000 (DEMO)',
    email: 'demo@inbatextils.example',
    gstin: '33DEMO0000A1Z5',
    softwareBrand: 'NUVOX SMART BILLING',
    tagline: 'Smart Billing. Simple Business.',
    allowNegativeStock: false,
    invoicePrefix: 'INT-2026-',
    offlineSimulation: false,
    syncStatus: 'ONLINE',
    lastSyncedAt: new Date().toISOString(),
  };

  const syncLogs = [
    { id: uuidv4(), timestamp: daysAgoIso(0, 9, 0), event: 'SYNC_COMPLETED', details: 'Initial demo sync completed (24 invoices).' },
  ];

  const auditLogs = [
    { id: uuidv4(), timestamp: daysAgoIso(0, 9, 0), actor: 'System', action: 'DEMO_SEED', details: 'Seeded INBA TEXTILS demo database.' },
  ];

  return {
    qrSeq,
    categories,
    products,
    customers,
    suppliers,
    counters,
    users,
    invoices,
    stockMovements,
    expenses,
    purchases,
    returns,
    settings,
    syncLogs,
    auditLogs,
  };
}

module.exports = { createSeedData };
