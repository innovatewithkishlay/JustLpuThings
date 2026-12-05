import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../config/env';
import fs from 'fs';
import path from 'path';

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

export class R2Service {
    private static _s3Client: S3Client | null = null;

    /**
     * Checks if actual Cloudflare R2 credentials are configured (and not template placeholders)
     */
    public static get isR2Configured(): boolean {
        return Boolean(
            env.R2_ACCOUNT_ID &&
            env.R2_ACCOUNT_ID !== 'your_account_id' &&
            env.R2_ACCESS_KEY_ID &&
            env.R2_ACCESS_KEY_ID !== 'your_access_key_id' &&
            env.R2_SECRET_ACCESS_KEY &&
            env.R2_SECRET_ACCESS_KEY !== 'your_secret_access_key' &&
            env.R2_BUCKET_NAME &&
            env.R2_BUCKET_NAME !== 'your_bucket_name'
        );
    }

    private static get s3(): S3Client {
        if (this._s3Client) return this._s3Client;

        if (!this.isR2Configured) {
            throw new Error('Cloudflare R2 credentials are not configured.');
        }

        this._s3Client = new S3Client({
            region: 'auto',
            endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
            credentials: {
                accessKeyId: env.R2_ACCESS_KEY_ID as string,
                secretAccessKey: env.R2_SECRET_ACCESS_KEY as string,
            },
        });

        return this._s3Client;
    }

    private static async withRetry<T>(fn: () => Promise<T>, timeoutMs = 10000, retries = 1): Promise<T> {
        let lastErr: any;
        for (let i = 0; i <= retries; i++) {
            try {
                const res = await Promise.race([
                    fn(),
                    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('TIMEOUT_EXCEEDED')), timeoutMs))
                ]);
                return res as T;
            } catch (err) {
                lastErr = err;
                console.warn(`[R2:WARN] Operation failed (attempt ${i + 1}/${retries + 1}):`, (err as Error).message);
            }
        }
        throw lastErr;
    }

    /**
     * Uploads a Buffer into R2, or falls back to local uploads/ directory for dev
     */
    static async uploadFile(buffer: Buffer, key: string, contentType: string = 'application/pdf'): Promise<boolean> {
        // 1. Cloudflare R2 Cloud Storage
        if (this.isR2Configured) {
            try {
                await this.withRetry(async () => {
                    const command = new PutObjectCommand({
                        Bucket: env.R2_BUCKET_NAME as string,
                        Key: key,
                        Body: buffer,
                        ContentType: contentType,
                    });
                    await this.s3.send(command);
                }, 10000, 1);
                console.log(`[STORAGE:R2] Successfully uploaded ${key} to Cloudflare R2.`);
                return true;
            } catch (error) {
                console.error('[STORAGE:R2:ERROR] Cloudflare upload failed:', error);
                return false;
            }
        }

        // 2. Local File System Fallback for Development
        try {
            const localFilePath = path.join(UPLOADS_DIR, key);
            const localDir = path.dirname(localFilePath);
            if (!fs.existsSync(localDir)) {
                fs.mkdirSync(localDir, { recursive: true });
            }
            fs.writeFileSync(localFilePath, buffer);
            console.log(`[STORAGE:LOCAL] Saved ${key} to local directory (${localFilePath}).`);
            return true;
        } catch (error) {
            console.error('[STORAGE:LOCAL:ERROR] Local disk write failed:', error);
            return false;
        }
    }

    /**
     * Generates a short-lived signed URL or local proxy stream URL
     */
    static async generateSignedUrl(key: string, expirySeconds: number = 120): Promise<string> {
        if (this.isR2Configured) {
            try {
                return await this.withRetry(async () => {
                    const command = new GetObjectCommand({
                        Bucket: env.R2_BUCKET_NAME as string,
                        Key: key,
                        ResponseContentType: 'application/pdf',
                        ResponseContentDisposition: 'inline',
                        ResponseCacheControl: 'no-store, no-cache, must-revalidate, max-age=0'
                    });
                    return await getSignedUrl(this.s3, command, { expiresIn: expirySeconds });
                }, 5000, 1);
            } catch (error) {
                console.error('[R2:ERROR] Signed URL generation failed:', error);
                throw { statusCode: 503, message: 'Storage layer unreachable. Please try again.' };
            }
        }

        // Local development URL pointing to proxy stream endpoint
        return `/api/v1/materials/local/${encodeURIComponent(key)}`;
    }

    /**
     * Deletes a file from R2 or local disk
     */
    static async deleteFile(key: string): Promise<boolean> {
        if (this.isR2Configured) {
            try {
                await this.withRetry(async () => {
                    const command = new DeleteObjectCommand({
                        Bucket: env.R2_BUCKET_NAME as string,
                        Key: key,
                    });
                    await this.s3.send(command);
                }, 10000, 1);
                return true;
            } catch (error) {
                console.error('[R2:ERROR] Delete failed:', error);
                return false;
            }
        }

        try {
            const localFilePath = path.join(UPLOADS_DIR, key);
            if (fs.existsSync(localFilePath)) {
                fs.unlinkSync(localFilePath);
            }
            return true;
        } catch (error) {
            console.error('[STORAGE:LOCAL:ERROR] Failed to delete local file:', error);
            return false;
        }
    }

    /**
     * Retrieves a ReadableStream for a given file Key
     */
    static async getReadableStream(key: string): Promise<any> {
        if (this.isR2Configured) {
            try {
                return await this.withRetry(async () => {
                    const command = new GetObjectCommand({
                        Bucket: env.R2_BUCKET_NAME as string,
                        Key: key,
                    });
                    const response = await this.s3.send(command);
                    return response.Body;
                }, 10000, 1);
            } catch (error) {
                console.error('[R2:ERROR] Failed to get R2 readable stream:', error);
                throw { statusCode: 503, message: 'Storage layer unreachable' };
            }
        }

        // Local file stream
        const localFilePath = path.join(UPLOADS_DIR, key);
        if (!fs.existsSync(localFilePath)) {
            throw { statusCode: 404, message: 'Material file not found on local disk.' };
        }
        return fs.createReadStream(localFilePath);
    }
}
