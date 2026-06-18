const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { SerialPort } = require('serialport');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ── Serial Port ke Arduino Uno ──────────────────────────────
const serialPort = new SerialPort({
    path:     'COM10',      // ← GANTI sesuai port Arduino Uno kamu
    baudRate: 9600,        // Arduino Uno default 9600
    autoOpen: false
});

serialPort.open((err) => {
    if (err) {
        console.error('[SerialPort] Gagal membuka port:', err.message);
        console.warn ('[SerialPort] Server tetap berjalan. Perintah servo akan diabaikan.');
    } else {
        console.log('[SerialPort] Arduino Uno terhubung di', serialPort.path);
    }
});

serialPort.on('error', (err) => {
    console.error('[SerialPort] Error:', err.message);
});

function sendSerial(cmd) {
    return new Promise((resolve, reject) => {
        if (!serialPort.isOpen) {
            return reject(new Error('Port serial tidak terbuka'));
        }
        serialPort.write(cmd + '\n', (err) => {
            if (err) reject(err);
            else     resolve();
        });
    });
}

// ── Route POST /servo ───────────────────────────────────────
app.post('/servo', async (req, res) => {
    const kelas = req.body?.prediction;

    if (!kelas) {
        return res.status(400).json({ status: 'ERROR', message: 'Field "prediction" kosong' });
    }

    console.log(`[Servo] Prediksi diterima: ${kelas}`);

    // Mapping langsung: nama kelas dari Teachable Machine = perintah ke Arduino
    // Pastikan nama kelas di Teachable Machine adalah: baju, celana, sepatu, unknown
    const validClasses = ['baju', 'celana', 'sepatu', 'unknown'];
    const kelasLower = kelas.toLowerCase();

    if (!validClasses.includes(kelasLower)) {
        console.warn('[Servo] Kelas tidak dikenal:', kelas);
        return res.status(200).json({ status: 'IGNORED', message: 'Kelas tidak dikenal: ' + kelas });
    }

    const command = kelasLower.toUpperCase();   // BAJU / CELANA / SEPATU / UNKNOWN

    try {
        await sendSerial(command);
        console.log(`[Servo] Perintah terkirim: ${command}`);
        return res.json({ status: 'OK', command });
    } catch (err) {
        console.error('[Servo] Gagal kirim serial:', err.message);
        return res.json({ status: 'SERIAL_ERROR', message: err.message, command });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`[Server] Berjalan di http://localhost:${PORT}`);
});
