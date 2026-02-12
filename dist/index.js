import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs';
import { Downloader } from './downloader/index.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const app = express();
const PORT = process.env.PORT || 3000;
// Middleware
app.use(express.json());
app.use(express.static(join(__dirname, '../public')));
// Store for download states
const downloadStates = new Map();
// Download endpoint
app.post('/api/download', async (req, res) => {
    const { url } = req.body;
    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }
    const downloadId = Date.now().toString();
    downloadStates.set(downloadId, { progress: 0, filename: '' });
    try {
        const downloader = new Downloader();
        const result = await downloader.download(url, (progress, filename) => {
            downloadStates.set(downloadId, { progress, filename });
        });
        downloadStates.set(downloadId, { progress: 100, filename: result.filename });
        res.json({
            success: true,
            downloadId,
            filename: result.filename,
            originalName: result.originalName
        });
    }
    catch (error) {
        downloadStates.set(downloadId, { progress: 0, filename: '', error: error.message });
        res.status(500).json({ error: error.message });
    }
});
// Download file endpoint
app.get('/api/download/:filename', (req, res) => {
    const { filename } = req.params;
    const filepath = join(__dirname, '../downloads', filename);
    if (fs.existsSync(filepath)) {
        res.download(filepath);
    }
    else {
        res.status(404).json({ error: 'File not found' });
    }
});
// Progress endpoint
app.get('/api/progress/:id', (req, res) => {
    const state = downloadStates.get(req.params.id);
    if (state) {
        res.json(state);
    }
    else {
        res.status(404).json({ error: 'Download not found' });
    }
});
// Cleanup old downloads
setInterval(() => {
    const downloadsDir = join(__dirname, '../downloads');
    if (fs.existsSync(downloadsDir)) {
        const files = fs.readdirSync(downloadsDir);
        const oneHourAgo = Date.now() - 60 * 60 * 1000;
        files.forEach(file => {
            const filepath = join(downloadsDir, file);
            const stats = fs.statSync(filepath);
            if (stats.mtimeMs < oneHourAgo) {
                fs.unlinkSync(filepath);
            }
        });
    }
}, 60 * 60 * 1000);
// Create downloads directory
const downloadsDir = join(__dirname, '../downloads');
if (!fs.existsSync(downloadsDir)) {
    fs.mkdirSync(downloadsDir, { recursive: true });
}
app.listen(PORT, () => {
    console.log(`Video Downloader running at http://localhost:${PORT}`);
});
