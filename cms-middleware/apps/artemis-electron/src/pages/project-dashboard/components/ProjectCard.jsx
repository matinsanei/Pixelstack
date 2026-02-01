import React, { useState } from 'react';
import { 
  Star, MoreVertical, Folder, Calendar, Clock, Users, 
  Package, FileText, Trash2, Archive, ExternalLink,
  Code2, Palette, Layout
} from 'lucide-react';

const ProjectCard = ({ 
  project, 
  viewMode = 'grid',
  onOpen, 
  onToggleStar, 
  onDelete, 
  onArchive 
}) => {
  const [showMenu, setShowMenu] = useState(false);

  const frameworkIcons = {
    react: Code2,
    next: Layout,
    vue: Palette
  };

  const FrameworkIcon = frameworkIcons[project.framework] || Code2;

  const formatDate = (date) => {
    const now = new Date();
    const diff = Math.floor((now - date) / 1000); // seconds
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  if (viewMode === 'list') {
    return (
      <div className="group relative bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-4 hover:shadow-md transition-all">
        <div className="flex items-center gap-4">
          {/* Icon */}
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-500 rounded-lg flex items-center justify-center shrink-0">
            <Folder className="w-6 h-6 text-white" />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-slate-900 dark:text-white truncate">
                {project.name}
              </h3>
              {project.starred && (
                <Star className="w-4 h-4 text-yellow-500 fill-yellow-500 shrink-0" />
              )}
              {project.status === 'archived' && (
                <span className="text-xs px-2 py-0.5 bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded">
                  Archived
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 truncate">
              {project.description}
            </p>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-6 text-xs text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-1">
              <Package className="w-4 h-4" />
              <span>{project.stats.components}</span>
            </div>
            <div className="flex items-center gap-1">
              <FileText className="w-4 h-4" />
              <span>{project.stats.pages}</span>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>{formatDate(project.lastModified)}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpen(project)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-all opacity-0 group-hover:opacity-100"
            >
              Open
            </button>
            
            <button
              onClick={() => onToggleStar(project.id)}
              className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-all"
            >
              <Star className={`w-4 h-4 ${project.starred ? 'text-yellow-500 fill-yellow-500' : 'text-slate-400'}`} />
            </button>

            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-all"
              >
                <MoreVertical className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              </button>

              {showMenu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                  <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-20 py-1">
                    <button
                      onClick={() => {
                        onArchive(project.id);
                        setShowMenu(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                    >
                      <Archive className="w-4 h-4" />
                      {project.status === 'archived' ? 'Unarchive' : 'Archive'}
                    </button>
                    <button
                      onClick={() => {
                        onDelete(project.id);
                        setShowMenu(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 flex items-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Grid view
  return (
    <div 
      className="group relative bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden hover:shadow-lg hover:scale-[1.01] transition-all cursor-pointer"
      onClick={() => onOpen(project)}
    >
      {/* Thumbnail */}
      <div className="h-24 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 relative overflow-hidden">
        <div className="absolute inset-0 bg-black/10 backdrop-blur-[2px]" />
        <div className="absolute inset-0 flex items-center justify-center">
          <FrameworkIcon className="w-10 h-10 text-white/80" />
        </div>
        
        {/* Quick Actions Overlay */}
        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleStar(project.id);
            }}
            className="p-1.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded hover:bg-white dark:hover:bg-slate-900 transition-all"
          >
            <Star className={`w-3.5 h-3.5 ${project.starred ? 'text-yellow-500 fill-yellow-500' : 'text-slate-600 dark:text-slate-400'}`} />
          </button>
          
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(!showMenu);
              }}
              className="p-1.5 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm rounded hover:bg-white dark:hover:bg-slate-900 transition-all"
            >
              <MoreVertical className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={(e) => { e.stopPropagation(); setShowMenu(false); }} />
                <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-20 py-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onArchive(project.id);
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2"
                  >
                    <Archive className="w-4 h-4" />
                    {project.status === 'archived' ? 'Unarchive' : 'Archive'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(project.id);
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 dark:hover:bg-red-900/20 text-red-600 flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Status Badge */}
        {project.status === 'archived' && (
          <div className="absolute bottom-2 left-2">
            <span className="text-[10px] px-1.5 py-0.5 bg-slate-900/70 text-white rounded backdrop-blur-sm">
              Archived
            </span>
          </div>
        )}

        {/* Star Badge */}
        {project.starred && (
          <div className="absolute top-2 left-2">
            <div className="p-1 bg-yellow-500/90 rounded backdrop-blur-sm">
              <Star className="w-3 h-3 text-white fill-white" />
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-3">
        <h3 className="font-semibold text-sm text-slate-900 dark:text-white mb-1 truncate">
          {project.name}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 mb-2 line-clamp-1">
          {project.description}
        </p>

        {/* Tags */}
        <div className="flex flex-wrap gap-1 mb-2">
          {project.tags.slice(0, 2).map((tag, index) => (
            <span
              key={index}
              className="text-[10px] px-1.5 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded"
            >
              {tag}
            </span>
          ))}
          {project.tags.length > 2 && (
            <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded">
              +{project.tags.length - 2}
            </span>
          )}
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5" title="Components">
              <Package className="w-3 h-3" />
              <span>{project.stats.components}</span>
            </div>
            <div className="flex items-center gap-0.5" title="Pages">
              <FileText className="w-3 h-3" />
              <span>{project.stats.pages}</span>
            </div>
          </div>
          <div className="flex items-center gap-0.5" title="Last modified">
            <Clock className="w-3 h-3" />
            <span>{formatDate(project.lastModified)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectCard;
