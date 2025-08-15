# Canvas LMS Raycast Extension

A Raycast extension that allows you to interact with Canvas Learning Management System directly from your desktop. View courses, check assignments, and navigate Canvas with ease.

## Features

- **📚 Course Management**: View all your active courses with enrollment status and start dates
- **📝 Assignment Tracking**: See upcoming assignments and due dates for the next 30 days
- **🔗 Quick Navigation**: Open courses and assignments directly in Canvas
- **📋 Course Information**: Access course codes and enrollment details
- **📝 Assignment Details**: View due dates and submission types

## Setup

### 1. Get Your Canvas API Token

1. Log into your Canvas instance
2. Go to **Account** → **Settings** → **API Keys**
3. Click **Generate API Key**
4. Give it a name (e.g., "Raycast Extension")
5. Copy the generated token (you won't be able to see it again)

### 2. Configure the Extension

1. Open Raycast and go to **Extensions**
2. Find "Canvas LMS" and click the gear icon to open preferences
3. Enter your Canvas instance URL (e.g., `https://canvas.instructure.com`)
4. Enter your API token
5. Save the preferences

### 3. Usage

- Use the command `Canvas LMS` in Raycast
- **Courses are displayed prominently at the top** - see your active courses and enrollment details
- View your assignments below the courses section
- Click on any item to see available actions
- Use "Open in Canvas" to navigate directly to Canvas pages
- Copy course codes or assignment names to clipboard

## Canvas Instance URLs

Common Canvas instance URLs:
- **Canvas Cloud**: `https://canvas.instructure.com`
- **Custom Instances**: Your institution's Canvas URL (e.g., `https://canvas.youruniversity.edu`)

## API Permissions

The extension requires the following Canvas API permissions:
- Read access to courses
- Read access to assignments
- Read access to user enrollments
- Read access to upcoming events

## Development

### Prerequisites

- Node.js 18+
- Raycast extension development environment

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

## Troubleshooting

### Common Issues

1. **"Configuration Error"**: Make sure you've set both Canvas URL and API token in preferences
2. **"Failed to load Canvas data"**: Check your API token and Canvas URL
3. **No courses showing**: Verify your API token has the correct permissions

### API Token Security

- Never share your API token
- The token is stored securely in Raycast preferences
- You can revoke the token from Canvas Settings if needed

## Contributing

Feel free to submit issues and enhancement requests!

## License

MIT License - see LICENSE file for details.