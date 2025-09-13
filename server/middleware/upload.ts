import multer from 'multer';
import { Request } from 'express';

// Define allowed file types
const ALLOWED_MIME_TYPES = [
  'text/plain',
  'application/octet-stream', // for .mcr files
];

const ALLOWED_EXTENSIONS = ['.mcr', '.gcode', '.nc', '.txt'];

// Configure multer for memory storage
const storage = multer.memoryStorage();

// File filter function
const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const originalName = file.originalname.toLowerCase();
  const hasValidExtension = ALLOWED_EXTENSIONS.some(ext => originalName.endsWith(ext));
  
  if (hasValidExtension) {
    cb(null, true);
  } else {
    cb(new Error(`Invalid file type. Allowed extensions: ${ALLOWED_EXTENSIONS.join(', ')}`));
  }
};

// Configure multer
export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max file size
    files: 10, // Maximum 10 files at once
  },
});

// Error handling for multer
export const handleUploadError = (error: any, req: Request, res: any, next: any) => {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return res.status(400).json({ 
          message: 'File too large. Maximum size is 50MB.' 
        });
      case 'LIMIT_FILE_COUNT':
        return res.status(400).json({ 
          message: 'Too many files. Maximum is 10 files at once.' 
        });
      case 'LIMIT_UNEXPECTED_FILE':
        return res.status(400).json({ 
          message: 'Unexpected file field.' 
        });
      default:
        return res.status(400).json({ 
          message: `Upload error: ${error.message}` 
        });
    }
  } else if (error) {
    return res.status(400).json({ 
      message: error.message 
    });
  }
  next();
};
