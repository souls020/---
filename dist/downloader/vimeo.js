import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export class VimeoDownloader {
    accessToken;
    async download(url, onProgress) {
        const videoId = this.extractVideoId(url);
        const info = await this.fetchVideoInfo(videoId);
        const bestStream = this.selectBestQuality(info.streams);
        if (!bestStream) {
            throw new Error('No suitable stream found for Vimeo video');
        }
        const title = this.sanitizeFilename(info.title);
        const ext = this.getExtension(bestStream.url) || 'mp4';
        const filename = `${title}_${Date.now()}.${ext}`;
        const filepath = path.join(__dirname, '../../downloads', filename);
        await this.downloadFile(bestStream.url, filepath, onProgress, filename);
        return { filename, originalName: info.title };
    }
    extractVideoId(url) {
        const match = url.match(/vimeo\.com\/(\d+)/);
        if (!match) {
            throw new Error('Invalid Vimeo URL');
        }
        return match[1];
    }
    async fetchVideoInfo(videoId) {
        // Using Vimeo's oembed API to get basic info
        const oembedUrl = `https://vimeo.com/api/oembed.json?url=https://vimeo.com/${videoId}`;
        const response = await fetch(oembedUrl);
        if (!response.ok) {
            throw new Error('Failed to fetch Vimeo video info');
        }
        const oembed = await response.json();
        // Note: For production, you'd need proper OAuth or Pro account access
        // This uses a simplified approach. For full video downloads,
        // you may need to use a library like 'vimeo-downloader' or
        // implement proper Vimeo API authentication.
        // For now, we'll try to get direct video URLs through
        // the Vimeo's progressive download feature if available
        return {
            title: oembed.title || 'Untitled',
            duration: 0,
            thumbnail_url: oembed.thumbnail_url || '',
            streams: []
        };
    }
    selectBestQuality(streams) {
        if (streams.length === 0)
            return null;
        // Sort by quality (prefer higher resolution)
        const sorted = [...streams].sort((a, b) => {
            const qualityA = parseInt(a.quality) || 0;
            const qualityB = parseInt(b.quality) || 0;
            return qualityB - qualityA;
        });
        return { url: sorted[0].url, quality: sorted[0].quality };
    }
    async downloadFile(url, filepath, onProgress, filename) {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to download: ${response.statusText}`);
        }
        if (!response.body) {
            throw new Error('No response body');
        }
        const totalBytes = parseInt(response.headers.get('content-length') || '0');
        const reader = response.body.getReader();
        const fileStream = fs.createWriteStream(filepath);
        let downloadedBytes = 0;
        while (true) {
            const { done, value } = await reader.read();
            if (done)
                break;
            downloadedBytes += value.length;
            fileStream.write(value);
            if (totalBytes > 0 && onProgress && filename) {
                const progress = Math.round((downloadedBytes / totalBytes) * 100);
                onProgress(progress, filename);
            }
        }
        fileStream.close();
    }
    getExtension(url) {
        const match = url.match(/\.(\w+)(?:\?|$)/);
        return match ? match[1] : null;
    }
    sanitizeFilename(filename) {
        return filename
            .replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_')
            .substring(0, 100);
    }
}
