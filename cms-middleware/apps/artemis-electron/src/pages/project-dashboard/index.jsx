import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Plus, Folder, Search, Filter, Grid3x3, List, Star, Clock, 
  Trash2, MoreVertical, FolderOpen, Package, Rocket, Zap,
  Settings, Download, Upload, GitBranch, Users, Calendar,
  TrendingUp, Code2, Palette, Layout, Box, CheckCircle2,
  AlertCircle, XCircle, Loader2
} from 'lucide-react';
import CreateProjectModal from './components/CreateProjectModal';
import ProjectCard from './components/ProjectCard';
import RecentActivity from './components/RecentActivity';
import QuickActions from './components/QuickActions';

const ProjectDashboard = () => {
  const navigate = useNavigate();
  
  // UI State
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'active', 'archived'
  const [sortBy, setSortBy] = useState('recent'); // 'recent', 'name', 'modified'
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  
  // Mock Projects Data - Ready for real implementation
  const [projects, setProjects] = useState([
    {
      id: 1,
      name: 'E-Commerce Platform',
      description: 'Modern online shopping experience with React',
      path: '/projects/ecommerce',
      framework: 'react',
      status: 'active',
      lastModified: new Date('2024-11-15T14:30:00'),
      created: new Date('2024-10-01T10:00:00'),
      thumbnail: null,
      stats: {
        components: 45,
        pages: 12,
        size: '2.4 MB'
      },
      tags: ['ecommerce', 'typescript', 'tailwind'],
      starred: true,
      team: 3
    },
    {
      id: 2,
      name: 'Portfolio Website',
      description: 'Personal portfolio with stunning animations',
      path: '/projects/portfolio',
      framework: 'react',
      status: 'active',
      lastModified: new Date('2024-11-14T09:15:00'),
      created: new Date('2024-10-15T14:00:00'),
      thumbnail: null,
      stats: {
        components: 23,
        pages: 6,
        size: '1.2 MB'
      },
      tags: ['portfolio', 'framer-motion'],
      starred: false,
      team: 1
    },
    {
      id: 3,
      name: 'Admin Dashboard',
      description: 'Analytics dashboard for business intelligence',
      path: '/projects/admin-dash',
      framework: 'react',
      status: 'active',
      lastModified: new Date('2024-11-13T16:45:00'),
      created: new Date('2024-09-20T11:30:00'),
      thumbnail: null,
      stats: {
        components: 67,
        pages: 18,
        size: '3.8 MB'
      },
      tags: ['dashboard', 'charts', 'admin'],
      starred: true,
      team: 5
    },
    {
      id: 4,
      name: 'Blog Platform',
      description: 'Content management system with MDX support',
      path: '/projects/blog',
      framework: 'next',
      status: 'active',
      lastModified: new Date('2024-11-12T11:20:00'),
      created: new Date('2024-10-05T09:00:00'),
      thumbnail: null,
      stats: {
        components: 34,
        pages: 9,
        size: '1.8 MB'
      },
      tags: ['blog', 'mdx', 'nextjs'],
      starred: false,
      team: 2
    },
    {
      id: 5,
      name: 'Landing Page',
      description: 'Marketing website with conversion optimization',
      path: '/projects/landing',
      framework: 'react',
      status: 'archived',
      lastModified: new Date('2024-10-28T13:10:00'),
      created: new Date('2024-09-10T08:00:00'),
      thumbnail: null,
      stats: {
        components: 18,
        pages: 4,
        size: '890 KB'
      },
      tags: ['landing', 'marketing'],
      starred: false,
      team: 1
    },
    {
      id: 6,
      name: 'Social Network',
      description: 'Community platform with real-time features',
      path: '/projects/social',
      framework: 'react',
      status: 'active',
      lastModified: new Date('2024-11-16T08:00:00'),
      created: new Date('2024-11-01T10:00:00'),
      thumbnail: null,
      stats: {
        components: 89,
        pages: 25,
        size: '5.2 MB'
      },
      tags: ['social', 'realtime', 'websocket'],
      starred: true,
      team: 8
    }
  ]);

  // Recent Activity Mock Data
  const [recentActivity] = useState([
    {
      id: 1,
      type: 'create',
      project: 'Social Network',
      action: 'Created new component',
      component: 'PostCard',
      time: '5 minutes ago',
      icon: Plus,
      color: 'text-green-600'
    },
    {
      id: 2,
      type: 'edit',
      project: 'E-Commerce Platform',
      action: 'Updated page layout',
      component: 'ProductPage',
      time: '2 hours ago',
      icon: Layout,
      color: 'text-blue-600'
    },
    {
      id: 3,
      type: 'deploy',
      project: 'Portfolio Website',
      action: 'Deployed to production',
      component: null,
      time: '1 day ago',
      icon: Rocket,
      color: 'text-purple-600'
    },
    {
      id: 4,
      type: 'collaborate',
      project: 'Admin Dashboard',
      action: 'Team member joined',
      component: 'Sarah Chen',
      time: '2 days ago',
      icon: Users,
      color: 'text-orange-600'
    }
  ]);

  // Stats for dashboard overview
  const stats = {
    totalProjects: projects.length,
    activeProjects: projects.filter(p => p.status === 'active').length,
    totalComponents: projects.reduce((sum, p) => sum + p.stats.components, 0),
    totalSize: projects.reduce((sum, p) => {
      const size = parseFloat(p.stats.size);
      return sum + (p.stats.size.includes('MB') ? size : size / 1000);
    }, 0).toFixed(1) + ' MB'
  };

  // Filter and search logic
  const filteredProjects = projects.filter(project => {
    const matchesSearch = project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         project.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         project.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesFilter = filterStatus === 'all' ? true : project.status === filterStatus;
    
    return matchesSearch && matchesFilter;
  });

  // Sort logic
  const sortedProjects = [...filteredProjects].sort((a, b) => {
    if (sortBy === 'recent') {
      return b.lastModified - a.lastModified;
    } else if (sortBy === 'name') {
      return a.name.localeCompare(b.name);
    } else if (sortBy === 'modified') {
      return b.lastModified - a.lastModified;
    }
    return 0;
  });

  // Handlers
  const handleCreateProject = () => {
    setShowCreateModal(true);
  };

  const handleOpenProject = (project) => {
    // Navigate to main editor with project loaded
    navigate('/main-visual-editor', { state: { project } });
  };

  const handleToggleStar = (projectId) => {
    setProjects(projects.map(p => 
      p.id === projectId ? { ...p, starred: !p.starred } : p
    ));
  };

  const handleDeleteProject = (projectId) => {
    if (window.confirm('Are you sure you want to delete this project?')) {
      setProjects(projects.filter(p => p.id !== projectId));
    }
  };

  const handleArchiveProject = (projectId) => {
    setProjects(projects.map(p => 
      p.id === projectId ? { ...p, status: p.status === 'archived' ? 'active' : 'archived' } : p
    ));
  };

  return (
    <div className="h-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/30 to-purple-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 flex flex-col">
      {/* Hero Header - Compact */}
      <div className="relative border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm shrink-0">
        <div className="px-6 py-4">
          {/* Title Section */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">
                Your Projects
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Build amazing experiences with Artemis
              </p>
            </div>
            
            {/* Create Project Button */}
            <button
              onClick={handleCreateProject}
              className="group flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg font-semibold shadow-md hover:shadow-lg transition-all text-sm"
            >
              <Plus className="w-4 h-4 group-hover:rotate-90 transition-transform" />
              New Project
            </button>
          </div>

          {/* Stats Bar - Compact */}
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 bg-white/80 dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50 rounded-lg px-3 py-2 flex items-center gap-2">
              <div className="w-7 h-7 bg-blue-500/15 rounded flex items-center justify-center">
                <Folder className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{stats.totalProjects}</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400">Projects</div>
              </div>
            </div>

            <div className="flex-1 bg-white/80 dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50 rounded-lg px-3 py-2 flex items-center gap-2">
              <div className="w-7 h-7 bg-green-500/15 rounded flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{stats.activeProjects}</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400">Active</div>
              </div>
            </div>

            <div className="flex-1 bg-white/80 dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50 rounded-lg px-3 py-2 flex items-center gap-2">
              <div className="w-7 h-7 bg-purple-500/15 rounded flex items-center justify-center">
                <Package className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{stats.totalComponents}</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400">Components</div>
              </div>
            </div>

            <div className="flex-1 bg-white/80 dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50 rounded-lg px-3 py-2 flex items-center gap-2">
              <div className="w-7 h-7 bg-orange-500/15 rounded flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <div className="text-lg font-bold text-slate-900 dark:text-white">{stats.totalSize}</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400">Size</div>
              </div>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search projects, tags, or descriptions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all"
              />
            </div>

            {/* Filter Dropdown */}
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="all">All Projects</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all cursor-pointer"
            >
              <option value="recent">Recently Modified</option>
              <option value="name">Name</option>
              <option value="modified">Last Modified</option>
            </select>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-1">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded transition-all ${
                  viewMode === 'grid' 
                    ? 'bg-blue-500 text-white' 
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Grid3x3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded transition-all ${
                  viewMode === 'list' 
                    ? 'bg-blue-500 text-white' 
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="p-6">
          <div className="grid grid-cols-12 gap-4">
            {/* Sidebar */}
            <div className="col-span-3 space-y-3">
              {/* Quick Actions */}
              <QuickActions onCreate={handleCreateProject} />

              {/* Recent Activity */}
              <RecentActivity activities={recentActivity} />
            </div>

            {/* Projects Grid/List */}
            <div className="col-span-9">
              {sortedProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-20 h-20 bg-slate-200 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
                    <FolderOpen className="w-10 h-10 text-slate-400" />
                  </div>
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">No projects found</h3>
                  <p className="text-slate-600 dark:text-slate-400 mb-4">
                    {searchQuery ? 'Try adjusting your search' : 'Create your first project to get started'}
                  </p>
                  {!searchQuery && (
                    <button
                      onClick={handleCreateProject}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all"
                    >
                      <Plus className="w-4 h-4" />
                      Create Project
                    </button>
                  )}
                </div>
              ) : (
                <div className={viewMode === 'grid' ? 'grid grid-cols-3 gap-3' : 'space-y-2'}>
                  {sortedProjects.map(project => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      viewMode={viewMode}
                      onOpen={handleOpenProject}
                      onToggleStar={handleToggleStar}
                      onDelete={handleDeleteProject}
                      onArchive={handleArchiveProject}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Create Project Modal */}
      {showCreateModal && (
        <CreateProjectModal
          onClose={() => setShowCreateModal(false)}
          onCreate={(newProject) => {
            setProjects([newProject, ...projects]);
            setShowCreateModal(false);
          }}
        />
      )}
    </div>
  );
};

export default ProjectDashboard;
