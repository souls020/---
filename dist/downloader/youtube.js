import ytdl from 'ytdl-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export class YouTubeDownloader {
    async download(url, onProgress) {
        const info = await ytdl.getInfo(url);
        const title = this.sanitizeFilename(info.videoDetails.title);
        const filename = `${title}_${Date.now()}.mp4`;
        const filepath = path.join(__dirname, '../../downloads', filename);
        // Get the best video with audio
        const format = ytdl.chooseFormat(info.formats, {
            quality: 'highest',
            filter: 'audioandvideo'
        });
        if (!format) {
            throw new Error('No suitable format found for YouTube video');
        }
        return new Promise((resolve, reject) => {
            const video = ytdl.downloadFromInfo(info, { format });
            let downloadedBytes = 0;
            let totalBytes = parseInt(format.contentLength || '0');
            video.on('data', (chunk) => {
                downloadedBytes += chunk.length;
                if (totalBytes > 0 && onProgress) {
                    const progress = Math.round((downloadedBytes / totalBytes) * 100);
                    onProgress(progress, filename);
                }
            });
            video.on('end', () => {
                resolve({ filename, originalName: info.videoDetails.title });
            });
            video.on('error', (err) => {
                // Clean up partial file
                if (fs.existsSync(filepath)) {
                    fs.unlinkSync(filepath);
                }
                reject(err);
            });
            // Pipe to file
            video.pipe(fs.createWriteStream(filepath));
        });
    }
    sanitizeFilename(filename) {
        return filename
            .replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')
            .substring(0, 100);
    }
}
