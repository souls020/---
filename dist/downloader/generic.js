import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export class GenericDownloader {
    browser;
    async download(url, onProgress) {
        const videoUrl = await this.extractVideoUrl(url);
        if (!videoUrl) {
            throw new Error('No video found on this webpage');
        }
        const title = `video_${Date.now()}`;
        const ext = this.getExtension(videoUrl) || 'mp4';
        const filename = `${title}.${ext}`;
        const filepath = path.join(__dirname, '../../downloads', filename);
        await this.downloadFile(videoUrl, filepath, onProgress, filename);
        return { filename, originalName: title };
    }
    async extractVideoUrl(url) {
        let browser = null;
        try {
            browser = await chromium.launch({ headless: true });
            const page = await browser.newPage();
            await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
            // Try to find video elements
            const videoUrls = await this.findVideoElements(page);
            if (videoUrls.length > 0) {
                return videoUrls[0];
            }
            // Try to find HLS/DASH streams in network requests
            const hlsUrl = await this.findHLSStream(page);
            if (hlsUrl) {
                return hlsUrl;
            }
            return null;
        }
        finally {
            if (browser) {
                await browser.close();
            }
        }
    }
    async findVideoElements(page) {
        const urls = [];
        // Find <video> elements with src
        const videoWithSrc = await page.evaluate(() => {
            const videos = document.querySelectorAll('video[src]');
            return Array.from(videos).map((v) => v.src);
        });
        urls.push(...videoWithSrc.filter((u) => u.startsWith('http')));
        // Find <source> elements inside <video>
        const sources = await page.evaluate(() => {
            const sourceElements = document.querySelectorAll('video source[src]');
            return Array.from(sourceElements).map((s) => s.src);
        });
        urls.push(...sources.filter((u) => u.startsWith('http')));
        return [...new Set(urls)];
    }
    async findHLSStream(page) {
        const hlsPattern = /\.m3u8(?:$|\?)/i;
        const dashPattern = /\.mpd(?:$|\?)/i;
        const requests = await page.evaluate((pattern) => {
            return window.performance
                .getEntriesByType('resource')
                .filter((r) => pattern.test(r.name))
                .map((r) => r.name);
        }, hlsPattern);
        if (requests.length > 0) {
            return requests[0];
        }
        return null;
    }
    async downloadFile(url, filepath, onProgress, filename) {
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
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
        const match = url.match(/\.(\w+)(?:\?|#|$)/);
        return match ? match[1].toLowerCase() : null;
    }
}
