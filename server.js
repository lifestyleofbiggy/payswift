// ============================================
// SIMPLE BACKEND SERVER - COPY THIS ENTIRE CODE
// ============================================

const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const axios = require('axios');
const app = express();

// ===== USE YOUR TEST SECRET KEY HERE =====
const PAYSTACK_SECRET_KEY = 'sk_test_7fd507fc21b7d8da4128323a8e946517829eeeff';

app.use(cors());
app.use(express.json());
app.use(express.static('.')); // Serve HTML file

// Store transactions in memory (for testing)
let transactions = [];

// Webhook endpoint for Paystack
app.post('/webhook/paystack', async (req, res) => {
    try {
        const event = req.body;
        console.log('Webhook received:', event.event);
        
        if (event.event === 'charge.success') {
            const data = event.data;
            const reference = data.reference;
            const amount = data.amount / 100;
            const email = data.customer.email;
            
            console.log(`✅ Payment successful!`);
            console.log(`   Reference: ${reference}`);
            console.log(`   Amount: ₦${amount}`);
            console.log(`   Email: ${email}`);
            
            // Store transaction
            transactions.push({
                reference,
                amount,
                email,
                status: 'success',
                date: new Date()
            });
            
            // Get service info from metadata
            const metadata = data.metadata || {};
            let serviceName = 'Unknown';
            let pin = null;
            
            if (metadata.custom_fields) {
                const serviceField = metadata.custom_fields.find(f => f.variable_name === 'service');
                const typeField = metadata.custom_fields.find(f => f.variable_name === 'type');
                
                if (serviceField) serviceName = serviceField.value;
                
                // Generate PIN for scratch cards
                if (typeField && typeField.value === 'scratch') {
                    pin = crypto.randomBytes(8).toString('hex').toUpperCase();
                    console.log(`🎫 Generated PIN: ${pin} for ${serviceName}`);
                }
            }
            
            console.log(`📧 Send confirmation to ${email}${pin ? ` with PIN: ${pin}` : ''}`);
        }
        
        res.sendStatus(200);
    } catch (error) {
        console.error('Webhook error:', error);
        res.sendStatus(500);
    }
});

// Verify payment endpoint
app.post('/api/verify-payment', async (req, res) => {
    try {
        const { reference } = req.body;
        
        const response = await axios.get(
            `https://api.paystack.co/transaction/verify/${reference}`,
            {
                headers: { Authorization: `Bearer ${PAYSTACK_SECRET_KEY}` }
            }
        );
        
        if (response.data.data.status === 'success') {
            res.json({ success: true, transaction: response.data.data });
        } else {
            res.json({ success: false, message: 'Payment not successful' });
        }
    } catch (error) {
        res.json({ success: false, error: error.message });
    }
});

// Get all transactions
app.get('/api/transactions', (req, res) => {
    res.json({ success: true, transactions });
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Server is running!' });
});

const PORT = 5000;
app.listen(PORT, () => {
    console.log(`
    ╔════════════════════════════════════════════╗
    ║   🚀 PAYSTACK BACKEND IS RUNNING!         ║
    ╠════════════════════════════════════════════╣
    ║   📡 Port: ${PORT}                            ║
    ║   🔗 URL: http://localhost:${PORT}            ║
    ║   💳 Paystack: TEST MODE                   ║
    ║   ✅ Secret Key Configured                  ║
    ╚════════════════════════════════════════════╝
    
    📝 Webhook URL for Paystack:
    https://your-ngrok-url/webhook/paystack
    
    💳 Test Card: 4123 4501 1000 3151
    📅 Expiry: Any future date
    🔢 CVV: Any 3 digits
    `);
});