import { YouTubeDownloader } from './youtube.js';
import { VimeoDownloader } from './vimeo.js';
import { GenericDownloader } from './generic.js';
export class Downloader {
    youtube = new YouTubeDownloader();
    vimeo = new VimeoDownloader();
    generic = new GenericDownloader();
    async download(url, onProgress) {
        // Detect platform
        if (this.isYouTube(url)) {
            return this.youtube.download(url, onProgress);
        }
        else if (this.isVimeo(url)) {
            return this.vimeo.download(url, onProgress);
        }
        else {
            return this.generic.download(url, onProgress);
        }
    }
    isYouTube(url) {
        return /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.?be)/i.test(url);
    }
    isVimeo(url) {
        return /^(https?:\/\/)?(www\.)?vimeo\.com/i.test(url);
    }
}
