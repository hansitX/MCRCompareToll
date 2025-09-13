# Overview

This is a Manufacturing Control Resource (MCR) Analysis and Optimization application built with a React frontend and Express.js backend. The system allows users to upload, analyze, and optimize MCR files (manufacturing control files like G-code and NC files) to improve manufacturing efficiency. The application features pattern detection, file comparison, optimization recommendations, and project management capabilities for manufacturing workflows.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript using Vite as the build tool
- **UI Components**: Built on top of Radix UI primitives with shadcn/ui component library
- **Styling**: Tailwind CSS with custom CSS variables for theming (dark theme focused)
- **State Management**: TanStack Query for server state management and caching
- **Routing**: Wouter for client-side routing
- **Form Handling**: React Hook Form with Zod validation

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM for type-safe database operations
- **File Upload**: Multer middleware for handling MCR file uploads (supports .mcr, .gcode, .nc, .txt files)
- **Session Management**: Express sessions with PostgreSQL store
- **Development**: Hot module replacement with Vite integration in development mode

## Core Services
- **MCR Parser**: Analyzes and parses manufacturing control files to extract operations, coordinates, and commands
- **Pattern Detection Engine**: Identifies optimization opportunities like redundant tool changes, inefficient paths, and suboptimal speed/feed settings
- **Optimization Engine**: Generates optimized MCR files based on detected patterns and user-defined constraints
- **Comparison Engine**: Provides diff functionality to compare different versions of MCR files

## Data Storage
- **Database**: PostgreSQL with connection pooling via Neon serverless
- **Schema**: Comprehensive schema including users, projects, MCR files, patterns, comparisons, and system logs
- **ORM**: Drizzle with automatic migrations and type-safe queries
- **File Storage**: Files stored as text content in database with metadata tracking

## API Structure
- RESTful API design with consistent error handling
- Endpoints for file upload, analysis, optimization, comparison, and project management
- Middleware for authentication (currently mocked), file validation, and error handling
- Request/response logging for debugging and monitoring

# External Dependencies

## Database Services
- **Neon Database**: Serverless PostgreSQL database with connection pooling
- **Drizzle Kit**: Database migration tool and schema management

## UI and Styling
- **Radix UI**: Accessible component primitives for dialog, dropdown, form controls
- **Tailwind CSS**: Utility-first CSS framework with custom configuration
- **Lucide React**: Icon library for consistent iconography
- **Recharts**: Chart library for analytics visualization

## Development Tools
- **Vite**: Fast build tool with HMR and plugin ecosystem
- **TypeScript**: Type safety across frontend and backend
- **ESBuild**: Fast bundling for production builds
- **Replit Plugins**: Development banner and cartographer for Replit integration

## File Processing
- **Multer**: File upload middleware with validation and size limits
- **Zod**: Schema validation for API requests and responses
- **Date-fns**: Date utility library for time calculations

## Authentication & Session
- **Connect PG Simple**: PostgreSQL session store for Express sessions
- **Express Session**: Session management middleware (authentication system is currently mocked)