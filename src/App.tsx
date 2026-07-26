import { useState } from 'react';
import { projectFiles, FileNode, flattenFiles } from './data/files';
import { Folder, FileCode2, FileText, ChevronRight, ChevronDown, Terminal, Menu, X } from 'lucide-react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

export default function App() {
  const [selectedFileId, setSelectedFileId] = useState<string>('README.md');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(['terraform-folder']));
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const flatFiles = flattenFiles(projectFiles);
  const activeFile = flatFiles.find(f => f.id === selectedFileId);

  const toggleFolder = (folderId: string) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(folderId)) {
      newExpanded.delete(folderId);
    } else {
      newExpanded.add(folderId);
    }
    setExpandedFolders(newExpanded);
  };

  const renderTree = (nodes: FileNode[], depth = 0) => {
    return nodes.map((node) => {
      if (node.type === 'folder') {
        const isExpanded = expandedFolders.has(node.id);
        return (
          <div key={node.id}>
            <button
              onClick={() => toggleFolder(node.id)}
              className="flex items-center w-full hover:bg-zinc-800/50 py-1.5 px-2 text-zinc-300 text-sm transition-colors"
              style={{ paddingLeft: `${depth * 12 + 8}px` }}
            >
              {isExpanded ? <ChevronDown size={14} className="mr-1 opacity-70" /> : <ChevronRight size={14} className="mr-1 opacity-70" />}
              <Folder size={14} className="mr-2 text-blue-400" />
              <span>{node.name}</span>
            </button>
            {isExpanded && node.children && (
              <div>{renderTree(node.children, depth + 1)}</div>
            )}
          </div>
        );
      }

      const isSelected = selectedFileId === node.id;
      return (
        <button
          key={node.id}
          onClick={() => setSelectedFileId(node.id)}
          className={`flex items-center w-full py-1.5 px-2 text-sm transition-colors ${
            isSelected ? 'bg-blue-500/10 text-blue-400' : 'hover:bg-zinc-800/50 text-zinc-400 hover:text-zinc-200'
          }`}
          style={{ paddingLeft: `${depth * 12 + 28}px` }}
        >
          {node.language === 'markdown' ? (
            <FileText size={14} className="mr-2 opacity-70" />
          ) : (
            <FileCode2 size={14} className="mr-2 text-purple-400 opacity-80" />
          )}
          <span>{node.name}</span>
        </button>
      );
    });
  };

  return (
    <div className="flex h-screen bg-[#0E1116] text-zinc-200 font-sans overflow-hidden">
      {/* Mobile Sidebar Toggle */}
      <button 
        className="md:hidden fixed top-3 left-3 z-50 p-2 bg-zinc-800 rounded-md"
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
      >
        {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Sidebar */}
      <aside 
        className={`${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} 
          fixed md:relative z-40 w-64 h-full bg-[#13171D] border-r border-zinc-800 transition-transform duration-300 ease-in-out shrink-0 flex flex-col`}
      >
        <div className="flex items-center px-4 h-14 border-b border-zinc-800 shrink-0">
          <Terminal size={18} className="mr-2 text-blue-400" />
          <span className="font-semibold text-sm tracking-wide">IaC PORTFOLIO</span>
        </div>
        <div className="p-2 overflow-y-auto grow custom-scrollbar">
          <div className="text-xs font-semibold text-zinc-500 mb-2 px-2 tracking-wider mt-2">EXPLORER</div>
          {renderTree(projectFiles)}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 h-full relative">
        {activeFile ? (
          <>
            <header className="flex items-center px-4 h-14 border-b border-zinc-800 bg-[#13171D] shrink-0 pl-14 md:pl-4 overflow-x-auto">
              <div className="flex items-center px-3 py-1 bg-zinc-800/40 rounded-t-md border-b-2 border-blue-500 whitespace-nowrap">
                {activeFile.language === 'markdown' ? (
                  <FileText size={14} className="mr-2 text-zinc-400" />
                ) : (
                  <FileCode2 size={14} className="mr-2 text-purple-400" />
                )}
                <span className="text-sm font-medium">{activeFile.name}</span>
              </div>
            </header>
            
            <div className="flex-1 overflow-auto bg-[#0E1116] p-4 md:p-6 custom-scrollbar">
              <div className="max-w-4xl mx-auto w-full">
                {activeFile.language === 'markdown' ? (
                   <div className="prose prose-invert max-w-none">
                     <SyntaxHighlighter
                        language="markdown"
                        style={vscDarkPlus}
                        customStyle={{ background: 'transparent', margin: 0, padding: 0 }}
                        wrapLines={true}
                        wrapLongLines={true}
                      >
                        {activeFile.content || ''}
                      </SyntaxHighlighter>
                   </div>
                ) : (
                  <div className="rounded-lg border border-zinc-800 bg-[#13171D] overflow-hidden shadow-xl">
                    <SyntaxHighlighter
                      language={activeFile.language || 'text'}
                      style={vscDarkPlus}
                      customStyle={{ margin: 0, padding: '1.5rem', background: 'transparent', fontSize: '14px', lineHeight: '1.5' }}
                      showLineNumbers={true}
                      lineNumberStyle={{ minWidth: '3em', paddingRight: '1em', color: '#4b5563', textAlign: 'right' }}
                    >
                      {activeFile.content || ''}
                    </SyntaxHighlighter>
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-zinc-500">
            Select a file to view
          </div>
        )}
      </main>
    </div>
  );
}
