# IaC Portfolio Viewer

An interactive CV portfolio showcasing Terraform and Ansible Infrastructure as Code (IaC) projects in a beautiful, IDE-like web interface. Built with React, Tailwind CSS, and Vite.

## 🚀 Features

- **Interactive File Explorer**: Navigate through a simulated directory structure of Terraform scripts and Ansible playbooks.
- **Syntax Highlighting**: Beautifully rendered code with syntax highlighting for HCL (Terraform), YAML (Ansible), Bash, and Markdown.
- **Responsive Design**: Fully responsive layout with a mobile-friendly collapsible sidebar.
- **Modern Tech Stack**: Built with React 19, Tailwind CSS 4, and Vite for blazing fast performance.

## 🛠️ Tech Stack

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS 4
- **Syntax Highlighting**: `react-syntax-highlighter` (Prism)
- **Icons**: `lucide-react`

## 📦 Getting Started

### Prerequisites

Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/iac-portfolio-viewer.git
   cd iac-portfolio-viewer
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:3000` (or the port specified in your terminal).

## 📂 Project Structure

- `/src/App.tsx`: Main application component handling the layout and state.
- `/src/data/files.ts`: Contains the structured mock data (Terraform, Ansible, Bash scripts) displayed in the file explorer.
- `/src/index.css`: Global styles including custom scrollbar definitions.

## 📝 Adding Your Own Code

You can easily customize the portfolio to showcase your own code. Open `/src/data/files.ts` and modify the `projectFiles` array to include your own folders, files, and code snippets.

## 📄 License

This project is open-source and available under the [MIT License](LICENSE).
