import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { adminService } from '../services/adminService';
import { apiService } from '../services/apiService';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHospitalAlt,
  faStethoscope,
  faUserMd,
  faSignOutAlt,
  faUsers,
  faChartLine,
  faDatabase,
  faUserShield,
  faExclamationTriangle,
  faClock,
  faServer,
  faCheckCircle,
  faTimesCircle,
  faEdit,
  faTrash,
  faPlus,
  faSearch,
  faFilter,
  faDownload,
  faSync,
  faTimes,
  faEye,
  faEyeSlash,
  faLock,
  faUnlock,
  faCog,
  faChartBar,
  faVirus,
  faUserPlus,
  faCalendar,
  faBriefcaseMedical,
  faExclamationCircle,
  faInfoCircle,
  faArrowLeft,
  faPercentage,
  faWifi,
  faMicrochip,
  faMemory,
  faHdd,
  faTachometerAlt,
  faHeartbeat,
  faShieldAlt,
  faEnvelope,
  faPhone,
  faBuilding,
  faUserGraduate,
  faArrowUp,
  faFileAlt,
  faClipboardList,
  faPrescriptionBottle,
  faChartPie,
} from '@fortawesome/free-solid-svg-icons';
import { useToast } from '../hooks/useToast';

const AdminDashboard = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { t } = useLanguage();

  // State management
  const [activeTab, setActiveTab] = useState('overview');
  const [users, setUsers] = useState([]);
  const [pendingUsers, setPendingUsers] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [systemStats, setSystemStats] = useState({
    totalUsers: 0,
    totalAnalyses: 0,
    tbPositive: 0,
    normal: 0,
    activeUsers: 0,
    systemUptime: '99.9%',
    avgResponseTime: '1.2s',
    todayAnalyses: 0,
  });
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userApprovalFilter, setUserApprovalFilter] = useState('all');
  const [showUserModal, setShowUserModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [sysPerf, setSysPerf] = useState({
    cpu: null,
    memory: null,
    disk: null,
    network: null,
    fetching: false,
    lastUpdated: null,
    error: null,
  });
  const [perfMetrics, setPerfMetrics] = useState({
    modelAccuracy: 0,
    tbDetectionRate: 0,
    avgAnalysisTime: 0,
    dailyLoadPct: 0,
  });

  const perfPollRef = React.useRef(null);
  const failureCountRef = React.useRef(0);
  const MAX_FAILURES = 3;

  // Clock ticker
  useEffect(() => {
    const ticker = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(ticker);
  }, []);

  // Load data on mount
  useEffect(() => {
    loadAllData();

    const refreshInterval = setInterval(() => {
      if (document.hidden) return;
      if (failureCountRef.current >= MAX_FAILURES) return;
      loadUsers();
      loadSystemStats();
    }, 30000);

    return () => clearInterval(refreshInterval);
  }, []);

  // Start/stop performance polling
  React.useEffect(() => {
    if (activeTab === 'system') {
      fetchSysPerf();
      perfPollRef.current = setInterval(fetchSysPerf, 5000);
    } else {
      clearInterval(perfPollRef.current);
    }
    return () => clearInterval(perfPollRef.current);
  }, [activeTab]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadUsers(),
        loadAnalyses(),
        loadSystemStats(),
      ]);
      failureCountRef.current = 0;
    } catch (error) {
      failureCountRef.current += 1;
      console.error('Failed to load data:', error);
      if (failureCountRef.current < MAX_FAILURES) {
        toast.error('Failed to load dashboard data');
      } else if (failureCountRef.current === MAX_FAILURES) {
        toast.error('Backend unreachable — polling paused. Start the Flask server and refresh.');
      }
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    const token = localStorage.getItem('authToken') || localStorage.getItem('token') || '';
    if (!token) return;

    try {
      const response = await adminService.getUsers();
      if (response.success) {
        setUsers(response.users || []);
      }
    } catch (error) {
      if (error?.code === 'TOKEN_EXPIRED') return;
      console.error('Failed to load users:', error);
    }

    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const res = await fetch(`${base}/admin/users/pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) return;
      const data = await res.json().catch(() => ({}));
      setPendingUsers(data.success ? (data.users || []) : []);
    } catch {
      setPendingUsers([]);
    }
  };

  const loadAnalyses = async () => {
    try {
      const response = await adminService.getAllAnalyses(100);
      if (response.success) {
        const list = response.analyses || [];
        setAnalyses(list);
        computePerformanceMetrics(list);
      }
    } catch (error) {
      console.error('Failed to load analyses:', error);
    }
  };

  const loadSystemStats = async () => {
    const token = localStorage.getItem('authToken') || localStorage.getItem('token') || '';
    if (!token) return;
    try {
      const response = await adminService.getSystemStats();
      if (response.success) {
        setSystemStats(prev => ({ ...prev, ...response.statistics }));
      }
    } catch (error) {
      if (String(error?.error).toLowerCase().includes('token')) return;
      console.error('Failed to load system stats:', error);
    }
  };

  const fetchSysPerf = async () => {
    setSysPerf(prev => ({ ...prev, fetching: true, error: null }));
    try {
      const response = await adminService.getPerformanceMetrics();
      if (response.success) {
        const m = response.metrics;
        setSysPerf({
          cpu: m.cpu_percent,
          memory: m.memory_percent,
          disk: m.disk_percent,
          network: m.network_mbps,
          fetching: false,
          lastUpdated: new Date(),
          error: null,
        });
      } else {
        setSysPerf(prev => ({ ...prev, fetching: false, error: 'Failed to fetch metrics' }));
      }
    } catch (err) {
      setSysPerf(prev => ({ ...prev, fetching: false, error: 'Server unreachable' }));
    }
  };

  const computePerformanceMetrics = (analysesList) => {
    if (!analysesList || analysesList.length === 0) {
      setPerfMetrics({ modelAccuracy: 0, tbDetectionRate: 0, avgAnalysisTime: 0, dailyLoadPct: 0 });
      return;
    }

    const totalConf = analysesList.reduce((s, a) => s + (parseFloat(a.confidence) || 0), 0);
    const modelAccuracy = totalConf / analysesList.length;
    const tbCount = analysesList.filter(a => a.condition === 'TB Positive').length;
    const tbDetectionRate = (tbCount / analysesList.length) * 100;
    const times = analysesList
      .map(a => parseFloat(String(a.processing_time || '').replace('s', '')))
      .filter(t => !isNaN(t) && t > 0);
    const avgAnalysisTime = times.length > 0 ? times.reduce((s, t) => s + t, 0) / times.length : 0;
    const todayStr = new Date().toDateString();
    const todayCount = analysesList.filter(a =>
      new Date(a.created_at || a.timestamp).toDateString() === todayStr
    ).length;
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const last7 = analysesList.filter(a =>
      new Date(a.created_at || a.timestamp).getTime() >= sevenDaysAgo
    ).length;
    const weeklyAvg = last7 / 7;
    const dailyLoadPct = weeklyAvg > 0
      ? Math.min(100, Math.round((todayCount / weeklyAvg) * 100))
      : todayCount > 0 ? 100 : 0;

    setPerfMetrics({
      modelAccuracy: Math.round(modelAccuracy * 10) / 10,
      tbDetectionRate: Math.round(tbDetectionRate * 10) / 10,
      avgAnalysisTime: Math.round(avgAnalysisTime * 100) / 100,
      dailyLoadPct,
    });
  };

  const handleLogout = () => {
    logout();
  };

  const handleRefresh = () => {
    toast.success('Refreshing data...');
    loadUsers();
    loadSystemStats();
    loadAnalyses();
  };

  const handleAddUser = () => {
    setSelectedUser(null);
    setShowUserModal(true);
  };

  const handleEditUser = (user) => {
    setSelectedUser(user);
    setShowUserModal(true);
  };

  const handleDeleteUser = (user) => {
    setSelectedUser(user);
    setShowDeleteConfirm(true);
  };

  const confirmDeleteUser = async () => {
    try {
      const response = await adminService.deleteUser(selectedUser.id);
      if (response.success) {
        toast.success(`User ${selectedUser.name} deleted successfully`);
        setShowDeleteConfirm(false);
        setSelectedUser(null);
        await loadUsers();
      }
    } catch (error) {
      toast.error(error.error || 'Failed to delete user');
    }
  };

  const handleToggleUserStatus = async (user) => {
    try {
      const response = await adminService.toggleUserStatus(user.id);
      if (response.success) {
        const newStatus = user.status === 'active' ? 'deactivated' : 'activated';
        toast.success(`User ${user.name} ${newStatus}`);
        await loadUsers();
      }
    } catch (error) {
      toast.error(error.error || 'Failed to update user status');
    }
  };

  const handleApproveUser = async (pendingUser) => {
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('authToken') || localStorage.getItem('token') || '';
      const res = await fetch(`${base}/admin/users/${pendingUser.id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        toast.success(`${pendingUser.name} approved — account is now active`);
        await loadUsers();
      } else {
        toast.error(data.error || 'Failed to approve user');
      }
    } catch {
      toast.error('Failed to approve user');
    }
  };

  const handleRejectUser = async (pendingUser) => {
    if (!window.confirm(`Reject registration for "${pendingUser.name}"?\n\nThey will not be able to log in.`)) return;
    try {
      const base = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const token = localStorage.getItem('authToken') || localStorage.getItem('token') || '';
      const res = await fetch(`${base}/admin/users/${pendingUser.id}/reject`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        toast.success(`${pendingUser.name}'s registration has been declined`);
        await loadUsers();
      } else {
        toast.error(data.error || 'Failed to reject user');
      }
    } catch {
      toast.error('Failed to reject user');
    }
  };

  const maskPatientName = (name) => {
    const EMPTY = [undefined, null, '', 'Unknown', 'N/A', '—', '-'];
    if (EMPTY.includes(name) || (typeof name === 'string' && name.trim() === '')) {
      return <span style={{ color: '#94a3b8', fontStyle: 'italic', fontWeight: 400 }}>No patient linked</span>;
    }
    return name.trim().split(/\s+/).map(part =>
      part.length <= 1 ? part + '*' : part[0] + '*'.repeat(part.length - 1)
    ).join(' ');
  };

  const maskPatientId = (id) => {
    if (!id || ['N/A', '—', '-', ''].includes(String(id).trim())) return id || 'N/A';
    const str = String(id).trim();
    if (str.length <= 4) return str;
    return '•'.repeat(Math.min(str.length - 4, 6)) + str.slice(-4);
  };

  const getFilteredUsers = () => {
    return users.filter(u => {
      const matchesSearch = u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
                            u.email.toLowerCase().includes(userSearch.toLowerCase());
      const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
      const matchesStatus = userFilter === 'all' ||
                           (userFilter === 'active' && u.status === 'active') ||
                           (userFilter === 'inactive' && u.status !== 'active');
      const matchesApproval = userApprovalFilter === 'all' ||
                              (userApprovalFilter === 'approved' && u.approval_status === 'approved') ||
                              (userApprovalFilter === 'pending' && u.approval_status === 'pending') ||
                              (userApprovalFilter === 'rejected' && u.approval_status === 'rejected');
      return matchesSearch && matchesRole && matchesStatus && matchesApproval;
    });
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'admin': return 'bg-gradient-to-r from-teal-500 to-purple-600';
      case 'doctor': return 'bg-gradient-to-r from-blue-500 to-blue-600';
      case 'nurse': return 'bg-gradient-to-r from-green-500 to-green-600';
      case 'radiologist': return 'bg-gradient-to-r from-cyan-500 to-cyan-600';
      case 'receptionist': return 'bg-gradient-to-r from-orange-500 to-orange-600';
      default: return 'bg-gradient-to-r from-gray-500 to-gray-600';
    }
  };

  const getStatusColor = (status, approvalStatus) => {
    if (approvalStatus === 'pending') return 'bg-amber-100 text-amber-800 border-amber-200';
    if (approvalStatus === 'rejected') return 'bg-red-100 text-red-800 border-red-200';
    return status === 'active'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : 'bg-red-100 text-red-800 border-red-200';
  };

  const getStatusLabel = (status, approvalStatus) => {
    if (approvalStatus === 'pending') return t('pendingApprovals');
    if (approvalStatus === 'rejected') return 'Rejected';
    return status === 'active' ? 'Active' : 'Inactive';
  };

  const getApprovalBadge = (approvalStatus) => {
    switch (approvalStatus) {
      case 'approved':
        return {
          bg: 'bg-green-100',
          text: 'text-green-800',
          icon: faCheckCircle,
          label: t('approvedUsers'),
        };
      case 'pending':
        return {
          bg: 'bg-amber-100',
          text: 'text-amber-800',
          icon: faClock,
          label: t('pendingApprovals'),
        };
      case 'rejected':
        return {
          bg: 'bg-red-100',
          text: 'text-red-800',
          icon: faTimesCircle,
          label: t('rejectedUsers'),
        };
      default:
        return {
          bg: 'bg-gray-100',
          text: 'text-gray-600',
          icon: faClock,
          label: 'Unknown',
        };
    }
  };

  // SMALLER STAT CARD - Reduced padding and text sizes
  const StatCard = ({ title, value, subValue, icon, color, trend }) => (
    <div className="bg-white rounded-xl shadow-md p-3 border border-gray-100 hover:shadow-lg transition-all duration-300">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-gray-500 mb-0.5">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {subValue && <p className="text-[11px] text-gray-500 mt-0.5">{subValue}</p>}
          {trend && (
            <div className="flex items-center gap-1 mt-1">
              <FontAwesomeIcon icon={faArrowUp} className="text-green-500 text-[10px]" />
              <span className="text-[10px] text-green-600">{trend}</span>
            </div>
          )}
        </div>
        <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center shadow-md`}>
          <FontAwesomeIcon icon={icon} className="text-white text-lg" />
        </div>
      </div>
    </div>
  );

  const tabs = [
    { id: 'overview', label: t('overview'), icon: faChartBar, color: 'purple' },
    { id: 'users', label: t('userManagement'), icon: faUsers, color: 'blue' },
    { id: 'analyses', label: t('analyses'), icon: faStethoscope, color: 'green' },
    { id: 'system', label: t('systemHealth'), icon: faServer, color: 'orange' },
    { id: 'statistics', label: t('statistics'), icon: faChartPie, color: 'indigo' },
  ];

  const exportData = (type) => {
    try {
      let rows = [];
      let filename = '';

      if (type === 'analyses') {
        filename = `analyses_export_${new Date().toISOString().slice(0, 10)}.csv`;
        rows = [
          ['Analysis ID', 'Patient ID', 'Doctor', 'Result', 'Confidence %', 'Triage', 'Processing Time', 'Date'],
          ...analyses.map(a => [
            a.analysis_id || '',
            maskPatientId(a.patient_id_str),
            a.analyzed_by_name || a.doctor_name || 'N/A',
            a.condition || '',
            a.confidence != null ? parseFloat(a.confidence).toFixed(1) : 'N/A',
            a.triage_level || '',
            a.processing_time || '',
            new Date(a.timestamp || a.created_at).toLocaleString(),
          ]),
        ];
      } else if (type === 'users') {
        filename = `users_export_${new Date().toISOString().slice(0, 10)}.csv`;
        rows = [
          ['ID', 'Name', 'Email', 'Role', 'Department', 'Status', 'Approval Status', 'Analyses', 'Last Login'],
          ...users.map(u => [
            u.id,
            u.name,
            u.email,
            u.role,
            u.department || '',
            u.status,
            u.approval_status || 'approved',
            u.analysisCount || 0,
            u.last_login ? new Date(u.last_login).toLocaleString() : 'Never',
          ]),
        ];
      }

      const csv = rows.map(r =>
        r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')
      ).join('\n');

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`${type === 'analyses' ? 'Analyses' : 'Users'} exported successfully`);
    } catch (err) {
      toast.error('Export failed: ' + err.message);
    }
  };

  // Calculate statistics
  const getStatistics = () => {
    const totalUsers = users.length;
    const activeUsersCount = users.filter(u => u.status === 'active').length;
    const inactiveUsersCount = users.filter(u => u.status !== 'active' && u.approval_status !== 'pending').length;
    const pendingApprovalsCount = pendingUsers.length;
    const approvedUsers = users.filter(u => u.approval_status === 'approved').length;
    const rejectedUsers = users.filter(u => u.approval_status === 'rejected').length;

    const totalAnalysesCount = analyses.length;
    const tbPositiveCount = analyses.filter(a => a.condition === 'TB Positive').length;
    const normalCount = analyses.filter(a => a.condition === 'Normal').length;
    const avgConfidence = analyses.length > 0
      ? (analyses.reduce((sum, a) => sum + (a.confidence || 0), 0) / analyses.length).toFixed(1)
      : 0;

    const doctorsCount = users.filter(u => u.role === 'doctor').length;
    const nursesCount = users.filter(u => u.role === 'nurse').length;
    const radiologistsCount = users.filter(u => u.role === 'radiologist').length;
    const receptionistsCount = users.filter(u => u.role === 'receptionist').length;
    const adminsCount = users.filter(u => u.role === 'admin').length;

    const today = new Date().toISOString().split('T')[0];
    const todayAnalyses = analyses.filter(a => {
      const date = new Date(a.created_at || a.timestamp).toISOString().split('T')[0];
      return date === today;
    }).length;

    return {
      users: { totalUsers, activeUsersCount, inactiveUsersCount, pendingApprovalsCount, approvedUsers, rejectedUsers },
      roles: { doctorsCount, nursesCount, radiologistsCount, receptionistsCount, adminsCount },
      analyses: { totalAnalysesCount, tbPositiveCount, normalCount, avgConfidence, todayAnalyses },
    };
  };

  const stats = getStatistics();

  // Circular Pie Chart Component
  const CircularPieChart = ({ data, size = 180, title }) => {
    const radius = size / 2 - 15;
    const center = size / 2;

    const getCoordinates = (angle) => {
      const radian = (angle * Math.PI) / 180;
      return {
        x: center + radius * Math.cos(radian),
        y: center + radius * Math.sin(radian),
      };
    };

    const total = data.reduce((sum, item) => sum + item.value, 0);

    const segments = [];
    let cumulativeAngle = -90;

    data.forEach((item) => {
      const angle = (item.value / total) * 360;
      const endAngle = cumulativeAngle + angle;

      const start = getCoordinates(cumulativeAngle);
      const end = getCoordinates(endAngle);

      const largeArcFlag = angle > 180 ? 1 : 0;

      const pathData = [
        `M ${center} ${center}`,
        `L ${start.x} ${start.y}`,
        `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`,
        'Z',
      ].join(' ');

      segments.push({
        path: pathData,
        color: item.color,
        label: item.label,
        value: item.value,
        percentage: ((item.value / total) * 100).toFixed(1),
      });

      cumulativeAngle = endAngle;
    });

    return (
      <div className="flex flex-col items-center">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {segments.map((segment, idx) => (
            <path key={idx} d={segment.path} fill={segment.color} stroke="white" strokeWidth="2" />
          ))}
          <circle cx={center} cy={center} r={radius * 0.6} fill="white" />
          <text x={center} y={center - 8} textAnchor="middle" fontSize="24" fontWeight="bold" fill="#1e293b" >
            {total}
          </text>
          <text x={center} y={center + 12} textAnchor="middle" fontSize="10" fill="#64748b" >
            Total
          </text>
        </svg>
        <div className="flex flex-wrap justify-center gap-3 mt-3">
          {segments.map((segment, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: segment.color }}></div>
              <span className="text-xs text-gray-600" >{segment.label}</span>
              <span className="text-xs font-semibold text-gray-800" >{segment.percentage}%</span>
            </div>
          ))}
        </div>
        <p className="text-sm font-semibold text-gray-700 mt-2" >{title}</p>
      </div>
    );
  };

  // Donut Pie Chart Component
  const DonutPieChart = ({ data, size = 200, title }) => {
    const radius = size / 2 - 20;
    const center = size / 2;

    const getCoordinates = (angle) => {
      const radian = (angle * Math.PI) / 180;
      return {
        x: center + radius * Math.cos(radian),
        y: center + radius * Math.sin(radian),
      };
    };

    const total = data.reduce((sum, item) => sum + item.value, 0);

    const segments = [];
    let cumulativeAngle = -90;

    data.forEach((item) => {
      const angle = (item.value / total) * 360;
      const endAngle = cumulativeAngle + angle;

      const start = getCoordinates(cumulativeAngle);
      const end = getCoordinates(endAngle);

      const largeArcFlag = angle > 180 ? 1 : 0;

      const pathData = [
        `M ${center} ${center}`,
        `L ${start.x} ${start.y}`,
        `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`,
        'Z',
      ].join(' ');

      segments.push({
        path: pathData,
        color: item.color,
        label: item.label,
        value: item.value,
        percentage: ((item.value / total) * 100).toFixed(1),
      });

      cumulativeAngle = endAngle;
    });

    return (
      <div className="flex flex-col items-center">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {segments.map((segment, idx) => (
            <path key={idx} d={segment.path} fill={segment.color} stroke="white" strokeWidth="2" />
          ))}
          <circle cx={center} cy={center} r={radius * 0.5} fill="white" />
        </svg>
        <div className="flex flex-wrap justify-center gap-4 mt-4">
          {segments.map((segment, idx) => (
            <div key={idx} className="text-center">
              <div className="w-3 h-3 rounded-full mx-auto mb-1" style={{ backgroundColor: segment.color }}></div>
              <div className="text-xs text-gray-600" >{segment.label}</div>
              <div className="text-sm font-bold text-gray-800" >{segment.value}</div>
              <div className="text-xs text-gray-500" >{segment.percentage}%</div>
            </div>
          ))}
        </div>
        <p className="text-sm font-semibold text-gray-700 mt-3" >{title}</p>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100" >
      {/* Header */}
      <header className="bg-gradient-to-r from-[#134e4a] via-[#0f766e] to-[#0d9488] shadow-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center backdrop-blur-sm">
                <FontAwesomeIcon icon={faUserShield} className="text-white text-xl" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-tight" >Healthcare AI Operations Dashboard</h1>
                <p className="text-xs text-teal-200 mt-0.5" >Enterprise Administration & Monitoring Portal</p>
                <span className="text-xs text-green-400 font-mono font-bold tabular-nums" >
                  {currentTime.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
                  {' · '}
                  {currentTime.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} {currentTime.getFullYear()}
                  {' / '}
                  {currentTime.toLocaleDateString('en-US', { weekday: 'long' })}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <LanguageSwitcher theme="dark" />
              <button
                onClick={handleRefresh}
                className="text-white/80 hover:text-white transition-all p-2 rounded-lg hover:bg-white/10"
                title="Refresh Data"
              >
                <FontAwesomeIcon icon={faSync} className="text-lg" />
              </button>
              <div className="text-right text-white border-l border-white/20 pl-4">
                <div className="text-sm font-semibold flex items-center gap-2" >
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  {user?.name || 'Admin'}
                </div>
                <div className="text-xs text-teal-200" >System Administrator</div>
              </div>
              <button
                onClick={handleLogout}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 border border-red-600"
                
              >
                <FontAwesomeIcon icon={faSignOutAlt} />
                <span className="text-sm font-medium">{t('logout')}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white shadow-md border-b border-gray-200 sticky top-[73px] z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-1 overflow-x-auto">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-3 px-5 font-medium text-sm transition-all duration-200 flex items-center gap-2 rounded-t-xl ${
                  activeTab === tab.id
                    ? `text-${tab.color}-600 border-b-2 border-${tab.color}-500 bg-${tab.color}-50`
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
                
              >
                <FontAwesomeIcon icon={tab.icon} className="text-base" />
                {tab.label}
                {tab.id === 'users' && pendingUsers.length > 0 && (
                  <span className="bg-red-500 text-white text-xs font-bold rounded-full min-w-[1.25rem] h-5 flex items-center justify-center px-1.5" >
                    {pendingUsers.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-16 w-16 border-4 border-[#0d9488] border-t-transparent mb-4"></div>
              <p className="text-gray-600 font-medium" >Loading dashboard data...</p>
            </div>
          </div>
        ) : (
          <>
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                {/* Stats Grid - Reduced gap from 6 to 4 */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard
                    title={t('totalUsers')}
                    value={systemStats.totalUsers}
                    subValue={`${systemStats.activeUsers} active users`}
                    icon={faUsers}
                    color="bg-gradient-to-br from-[#0d9488] to-[#0f766e]"
                    trend="+12% this month"
                  />
                  <StatCard
                    title={t('totalAnalyses')}
                    value={systemStats.totalAnalyses}
                    subValue={`${systemStats.todayAnalyses} today`}
                    icon={faChartLine}
                    color="bg-gradient-to-br from-sky-500 to-sky-700"
                  />
                  <StatCard
                    title={t('tbPositiveCases')}
                    value={systemStats.tbPositive}
                    subValue={systemStats.totalAnalyses > 0
                      ? `${((systemStats.tbPositive / systemStats.totalAnalyses) * 100).toFixed(1)}% of total`
                      : '0% of total'}
                    icon={faVirus}
                    color="bg-gradient-to-br from-rose-500 to-rose-600"
                  />
                  <StatCard
                    title={t('systemUptime')}
                    value={systemStats.systemUptime}
                    subValue={`Avg response: ${systemStats.avgResponseTime}`}
                    icon={faServer}
                    color="bg-gradient-to-br from-emerald-500 to-emerald-600"
                  />
                </div>

                {/* Performance Metrics Row */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-white rounded-2xl shadow-lg p-6 lg:col-span-2" >
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2" >
                        <div className="w-8 h-8 bg-teal-100 rounded-lg flex items-center justify-center">
                          <FontAwesomeIcon icon={faChartLine} className="text-[#0d9488]" />
                        </div>
                        AI Model Performance
                      </h3>
                      <span className="text-xs text-gray-400" >Real-time metrics</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="text-center p-4 bg-gradient-to-br from-teal-50 to-teal-100 rounded-xl">
                        <div className="text-3xl font-bold text-teal-700" >{perfMetrics.modelAccuracy}%</div>
                        <div className="text-xs text-[#0d9488] mt-1" >{t('modelAccuracy')}</div>
                        <div className="w-full bg-teal-200 rounded-full h-1.5 mt-3">
                          <div className="bg-[#0d9488] h-1.5 rounded-full" style={{ width: `${perfMetrics.modelAccuracy}%` }}></div>
                        </div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl">
                        <div className="text-3xl font-bold text-blue-700" >{perfMetrics.tbDetectionRate}%</div>
                        <div className="text-xs text-blue-600 mt-1" >{t('detectionRate')}</div>
                        <div className="w-full bg-blue-200 rounded-full h-1.5 mt-3">
                          <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${perfMetrics.tbDetectionRate}%` }}></div>
                        </div>
                      </div>
                      <div className="text-center p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-xl">
                        <div className="text-3xl font-bold text-green-700" >{perfMetrics.avgAnalysisTime}s</div>
                        <div className="text-xs text-green-600 mt-1" >{t('avgResponseTime')}</div>
                        <div className="text-xs text-gray-500 mt-2" >↓ 0.3s from last week</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl shadow-lg p-6" >
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2" >
                      <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                        <FontAwesomeIcon icon={faClock} className="text-blue-600" />
                      </div>
                      Quick Actions
                    </h3>
                    <div className="space-y-3">
                      <button
                        onClick={handleAddUser}
                        className="w-full flex items-center gap-3 p-3 bg-gradient-to-r from-teal-50 to-teal-100 hover:from-teal-100 hover:to-teal-200 rounded-xl transition-all"
                        
                      >
                        <div className="w-8 h-8 bg-[#0d9488] rounded-lg flex items-center justify-center">
                          <FontAwesomeIcon icon={faUserPlus} className="text-white text-sm" />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-sm font-semibold text-[#134e4a]" >{t('addUser')}</p>
                          <p className="text-xs text-[#0d9488]" >{t('createStaffAccount')}</p>
                        </div>
                        <FontAwesomeIcon icon={faArrowLeft} className="text-teal-300 text-xs rotate-180" />
                      </button>
                      <button
                        onClick={() => setActiveTab('users')}
                        className="w-full flex items-center gap-3 p-3 bg-gradient-to-r from-blue-50 to-blue-100 hover:from-blue-100 hover:to-blue-200 rounded-xl transition-all"
                        
                      >
                        <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
                          <FontAwesomeIcon icon={faUsers} className="text-white text-sm" />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-sm font-semibold text-blue-900" >{t('userManagement')}</p>
                          <p className="text-xs text-blue-600" >{t('reviewPendingApprovals')}</p>
                        </div>
                        <FontAwesomeIcon icon={faArrowLeft} className="text-blue-400 text-xs rotate-180" />
                      </button>
                      <button
                        onClick={() => setActiveTab('system')}
                        className="w-full flex items-center gap-3 p-3 bg-gradient-to-r from-green-50 to-green-100 hover:from-green-100 hover:to-green-200 rounded-xl transition-all"
                        
                      >
                        <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
                          <FontAwesomeIcon icon={faServer} className="text-white text-sm" />
                        </div>
                        <div className="flex-1 text-left">
                          <p className="text-sm font-semibold text-green-900" >{t('systemHealth')}</p>
                          <p className="text-xs text-green-600" >{t('monitorPerformance')}</p>
                        </div>
                        <FontAwesomeIcon icon={faArrowLeft} className="text-green-400 text-xs rotate-180" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Recent Activity */}
                <div className="bg-white rounded-2xl shadow-lg overflow-hidden" >
                  <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2" >
                      <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                        <FontAwesomeIcon icon={faClock} className="text-amber-600" />
                      </div>
                      Recent System Activity
                    </h3>
                    <span className="text-xs text-gray-400" >Last 5 analyses</span>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {analyses.slice(0, 5).map((analysis, index) => (
                      <div key={index} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-2 h-2 rounded-full ${
                              analysis.condition === 'TB Positive' ? 'bg-red-500' : 'bg-green-500'
                            }`}></div>
                            <div>
                              <p className="text-sm font-medium text-gray-900" >
                                {analysis.analyzed_by_name || analysis.doctor_name || 'Doctor'} analyzed{' '}
                                <span className="text-gray-500 italic">
                                  <FontAwesomeIcon icon={faLock} className="text-xs mr-1 text-gray-400" />
                                  {maskPatientName(analysis.patient_name || analysis.name)}
                                </span>
                              </p>
                              <div className="flex items-center gap-3 mt-1">
                                <span className={`text-xs px-2 py-0.5 rounded-full ${
                                  analysis.condition === 'TB Positive'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-green-100 text-green-700'
                                }`} >
                                  {analysis.condition}
                                </span>
                                <span className="text-xs text-gray-400" >
                                  Confidence: {analysis.confidence != null ? parseFloat(analysis.confidence).toFixed(1) + '%' : 'N/A'}
                                </span>
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-gray-400" >{new Date(analysis.timestamp || analysis.created_at).toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                    {analyses.length === 0 && (
                      <div className="px-6 py-12 text-center text-gray-400">
                        <FontAwesomeIcon icon={faStethoscope} className="text-4xl mb-3 text-gray-300" />
                        <p >{t('noData')}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Users Tab */}
            {activeTab === 'users' && (
              <div className="space-y-6">
                {/* Pending Approvals Card */}
                {pendingUsers.length > 0 && (
                  <div className="bg-white rounded-2xl shadow-lg overflow-hidden border-l-4 border-amber-400">
                    <div className="px-6 py-4 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                          <FontAwesomeIcon icon={faExclamationCircle} className="text-amber-600 text-lg" />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-sm font-bold text-amber-900" >{t('pendingApprovals')}</h3>
                          <p className="text-xs text-amber-700 mt-0.5" >
                            These users have completed registration and are waiting for your approval
                          </p>
                        </div>
                        <span className="bg-amber-500 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm" >
                          {pendingUsers.length} {t('pendingApprovals')}
                        </span>
                      </div>
                    </div>
                    <div className="divide-y divide-gray-100">
                      {pendingUsers.map((pu) => (
                        <div key={pu.id} className="px-6 py-4 flex items-center gap-4 hover:bg-amber-50/30 transition-colors">
                          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white font-bold text-base shadow-md" >
                            {(pu.name || '?')[0].toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900" >{pu.name}</p>
                            <p className="text-xs text-gray-500" >{pu.email}</p>
                          </div>
                          <div className="hidden md:flex items-center gap-2">
                            <span className="px-2 py-1 text-xs font-medium rounded-full capitalize bg-teal-100 text-teal-700" >
                              {pu.role}
                            </span>
                            {pu.department && (
                              <span className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded-full" >
                                {pu.department.replace('_', ' ')}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleApproveUser(pu)}
                              className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white text-xs font-semibold rounded-lg transition-all shadow-sm"
                              
                            >
                              <FontAwesomeIcon icon={faCheckCircle} />
                              Approve
                            </button>
                            <button
                              onClick={() => handleRejectUser(pu)}
                              className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-red-50 text-red-600 text-xs font-semibold rounded-lg transition-all border border-red-200"
                              
                            >
                              <FontAwesomeIcon icon={faTimesCircle} />
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* User Management Header */}
                <div className="bg-white rounded-2xl shadow-lg p-6" >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900" >{t('userManagement')}</h3>
                      <p className="text-sm text-gray-500 mt-1" >{t('manageUsersDesc')}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => exportData('users')}
                        className="bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700 px-4 py-2 rounded-xl transition-all flex items-center gap-2 shadow-sm"
                        
                      >
                        <FontAwesomeIcon icon={faDownload} />
                        Export CSV
                      </button>
                      <button
                        onClick={handleAddUser}
                        className="bg-gradient-to-r from-teal-500 to-purple-600 text-white hover:from-purple-600 hover:to-purple-700 px-4 py-2 rounded-xl transition-all flex items-center gap-2 shadow-sm"
                        
                      >
                        <FontAwesomeIcon icon={faUserPlus} />
                        Add User
                      </button>
                    </div>
                  </div>

                  {/* Search and Filters */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                    <div className="relative">
                      <FontAwesomeIcon icon={faSearch} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-sm" />
                      <input
                        type="text"
                        placeholder="Search by name or email..."
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
                        
                      />
                    </div>
                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      className="px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none bg-white"
                      
                    >
                      <option value="all">{t('all') + ' ' + t('role') + 's'}</option>
                      <option value="admin">{t('administrator')}</option>
                      <option value="doctor">{t('doctor')}</option>
                      <option value="radiologist">{t('radiologist')}</option>
                      <option value="nurse">{t('nurse')}</option>
                      <option value="receptionist">{t('receptionist')}</option>
                    </select>
                    <select
                      value={userFilter}
                      onChange={(e) => setUserFilter(e.target.value)}
                      className="px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none bg-white"
                      
                    >
                      <option value="all">{t('all') + ' ' + t('status')}</option>
                      <option value="active">{t('active')}</option>
                      <option value="inactive">{t('inactive')}</option>
                    </select>
                    <select
                      value={userApprovalFilter}
                      onChange={(e) => setUserApprovalFilter(e.target.value)}
                      className="px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none bg-white"
                      
                    >
                      <option value="all">{t('all') + ' ' + t('approvalStatus')}</option>
                      <option value="approved">{t('approvedUsers')}</option>
                      <option value="pending">{t('pendingApprovals')}</option>
                      <option value="rejected">{t('rejectedUsers')}</option>
                    </select>
                  </div>

                  {/* Users Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full" >
                      <thead>
                        <tr className="border-b-2 border-gray-200">
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('fullName')}</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('role')}</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('department')}</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('status')}</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('approvalStatus')}</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('lastLogin')}</th>
                          <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('analyses')}</th>
                          <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">{t('actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {getFilteredUsers().length === 0 && (
                          <tr>
                            <td colSpan="8" className="px-4 py-12 text-center text-gray-400">
                              <FontAwesomeIcon icon={faUsers} className="text-4xl mb-3 text-gray-300" />
                              <p >{t('noData')}</p>
                            </td>
                          </tr>
                        )}
                        {getFilteredUsers().map((userItem) => {
                          const approvalBadge = getApprovalBadge(userItem.approval_status);
                          return (
                            <tr key={userItem.id} className="hover:bg-gray-50 transition-colors">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <div className={`w-9 h-9 rounded-lg ${getRoleColor(userItem.role)} flex items-center justify-center text-white font-semibold text-sm shadow-sm`} >
                                    {userItem.name.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="text-sm font-medium text-gray-900" >{userItem.name}</div>
                                    <div className="text-xs text-gray-500" >{userItem.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span className="px-2 py-1 text-xs rounded-full capitalize font-medium bg-teal-100 text-teal-700" >
                                  {userItem.role}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-600" >{userItem.department?.replace('_', ' ') || 'N/A'}</td>
                              <td className="px-4 py-3">
                                <span className={`px-2 py-1 text-xs rounded-full font-medium border ${getStatusColor(userItem.status, userItem.approval_status)}`} >
                                  {getStatusLabel(userItem.status, userItem.approval_status)}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs rounded-full font-medium ${approvalBadge.bg} ${approvalBadge.text}`} >
                                  <FontAwesomeIcon icon={approvalBadge.icon} className="text-xs" />
                                  {approvalBadge.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-500" >
                                {userItem.last_login ? new Date(userItem.last_login).toLocaleDateString() : 'Never'}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 text-center font-semibold" >
                                {userItem.analysisCount || userItem.analysis_count || 0}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => handleEditUser(userItem)}
                                    className="text-blue-600 hover:text-blue-800 p-1.5 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit User"
                                  >
                                    <FontAwesomeIcon icon={faEdit} />
                                  </button>
                                  <button
                                    onClick={() => handleToggleUserStatus(userItem)}
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      userItem.status === 'active'
                                        ? 'text-orange-600 hover:text-orange-800 hover:bg-orange-50'
                                        : 'text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50'
                                    }`}
                                    title={userItem.status === 'active' ? 'Deactivate' : 'Activate'}
                                  >
                                    <FontAwesomeIcon icon={userItem.status === 'active' ? faLock : faUnlock} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteUser(userItem)}
                                    className={`text-red-600 hover:text-red-800 p-1.5 hover:bg-red-50 rounded-lg transition-colors ${
                                      userItem.role === 'admin' ? 'opacity-50 cursor-not-allowed' : ''
                                    }`}
                                    title="Delete User"
                                    disabled={userItem.role === 'admin'}
                                  >
                                    <FontAwesomeIcon icon={faTrash} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Analyses Tab */}
            {activeTab === 'analyses' && (
              <div className="bg-white rounded-2xl shadow-lg overflow-hidden" >
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900" >{t('analyses')}</h3>
                    <p className="text-sm text-gray-500 mt-1" >{t('analysisHistory')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => exportData('analyses')}
                      className="bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700 px-4 py-2 rounded-xl transition-all flex items-center gap-2 shadow-sm"
                      
                    >
                      <FontAwesomeIcon icon={faDownload} />
                      Export Data
                    </button>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 rounded-lg">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-xs text-green-700" >Normal: {analyses.filter(a => a.condition === 'Normal').length}</span>
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 rounded-lg">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span className="text-xs text-red-700" >TB Positive: {analyses.filter(a => a.condition === 'TB Positive').length}</span>
                    </div>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" >
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-gray-600">ID</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('patientName')}</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('doctor')}</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('analysisResult')}</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('confidence')}</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('processingTime')}</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-600">{t('date')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {analyses.length === 0 && (
                        <tr>
                          <td colSpan="7" className="px-4 py-12 text-center text-gray-400">
                            <FontAwesomeIcon icon={faStethoscope} className="text-4xl mb-3 text-gray-300" />
                            <p >{t('noData')}</p>
                          </td>
                        </tr>
                      )}
                      {analyses.map((analysis) => (
                        <tr key={analysis.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs text-gray-500">{analysis.analysis_id?.slice(-8) || 'N/A'}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium flex items-center gap-1 text-gray-800" >
                                <FontAwesomeIcon icon={faLock} className="text-xs text-gray-400" />
                                {maskPatientName(analysis.patient_name || analysis.name)}
                              </span>
                              <span className="text-xs text-gray-400 font-mono">{maskPatientId(analysis.patient_id_str)}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-700" >{analysis.analyzed_by_name || analysis.doctor_name || 'N/A'}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-1 text-xs rounded-full font-medium ${
                              analysis.condition === 'TB Positive'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-green-100 text-green-700'
                            }`} >
                              {analysis.condition}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="text-gray-700 font-medium" >{analysis.confidence != null ? parseFloat(analysis.confidence).toFixed(1) + '%' : 'N/A'}</span>
                              {analysis.confidence && (
                                <div className="w-16 bg-gray-200 rounded-full h-1.5">
                                  <div className="bg-[#0d9488] h-1.5 rounded-full" style={{ width: `${Math.min(100, parseFloat(analysis.confidence))}%` }}></div>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-500" >{analysis.processing_time || 'N/A'}</td>
                          <td className="px-4 py-3 text-gray-500 text-xs" >{new Date(analysis.timestamp || analysis.created_at).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* System Health Tab */}
            {activeTab === 'system' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* System Status Card */}
                  <div className="bg-white rounded-2xl shadow-lg p-6" >
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2" >
                      <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                        <FontAwesomeIcon icon={faServer} className="text-green-600" />
                      </div>
                      System Status
                    </h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                          <span className="text-sm font-medium text-gray-700" >{t('apiServer')}</span>
                        </div>
                        <span className="text-xs text-green-700 font-semibold bg-green-200 px-2 py-1 rounded-full" >{t('online').toUpperCase()}</span>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                          <span className="text-sm font-medium text-gray-700" >{t('database')}</span>
                        </div>
                        <span className="text-xs text-green-700 font-semibold bg-green-200 px-2 py-1 rounded-full" >{t('connected').toUpperCase()}</span>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                          <span className="text-sm font-medium text-gray-700" >{t('aiModel')}</span>
                        </div>
                        <span className="text-xs text-green-700 font-semibold bg-green-200 px-2 py-1 rounded-full" >{t('active').toUpperCase()}</span>
                      </div>
                      <div className={`flex items-center justify-between p-3 rounded-xl ${
                        sysPerf.disk && sysPerf.disk >= 90 ? 'bg-gradient-to-r from-red-50 to-orange-50' : 'bg-gradient-to-r from-green-50 to-emerald-50'
                      }`}>
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${sysPerf.disk && sysPerf.disk >= 90 ? 'bg-red-500' : 'bg-green-500'} ${sysPerf.disk && sysPerf.disk >= 90 ? '' : 'animate-pulse'}`}></div>
                          <span className="text-sm font-medium text-gray-700" >Storage</span>
                        </div>
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                          sysPerf.disk && sysPerf.disk >= 90 ? 'bg-red-200 text-red-800' : 'bg-green-200 text-green-800'
                        }`} >
                          {sysPerf.disk !== null ? `${sysPerf.disk.toFixed(1)}% USED` : systemStats.diskUsage ? `${systemStats.diskUsage}% USED` : 'OPTIMAL'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Performance Metrics */}
                  <div className="bg-white rounded-2xl shadow-lg p-6" >
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2" >
                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                          <FontAwesomeIcon icon={faTachometerAlt} className="text-blue-600" />
                        </div>
                        Performance Metrics
                      </h3>
                      <div className="flex items-center gap-2">
                        {sysPerf.fetching && (
                          <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        )}
                        {sysPerf.lastUpdated && (
                          <span className="text-xs text-gray-400" >
                            {sysPerf.lastUpdated.toLocaleTimeString()}
                          </span>
                        )}
                        <button
                          onClick={fetchSysPerf}
                          disabled={sysPerf.fetching}
                          className="text-blue-600 hover:text-blue-800 disabled:opacity-40"
                        >
                          <FontAwesomeIcon icon={faSync} />
                        </button>
                      </div>
                    </div>

                    {sysPerf.error ? (
                      <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-3 rounded-xl" >
                        <FontAwesomeIcon icon={faExclamationCircle} />
                        {sysPerf.error} — install <code className="bg-red-100 px-1 rounded">psutil</code>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {[
                          { label: t('cpuUsage'), icon: faMicrochip, value: sysPerf.cpu, unit: '%', color: 'blue' },
                          { label: t('memoryUsage'), icon: faMemory, value: sysPerf.memory, unit: '%', color: 'purple' },
                          { label: t('diskUsage'), icon: faHdd, value: sysPerf.disk, unit: '%', color: 'orange' },
                          { label: t('networkSpeed'), icon: faWifi, value: sysPerf.network, unit: ' Mbps', color: 'green' },
                        ].map(({ label, icon, value, unit, color }) => {
                          const isReady = value !== null;
                          const pct = isReady ? Math.min(100, Math.round(value)) : 0;
                          const getColorClass = () => {
                            if (!isReady) return 'bg-gray-300';
                            if (pct >= 80) return 'bg-red-500';
                            if (pct >= 50) return 'bg-yellow-500';
                            return `bg-${color}-500`;
                          };
                          return (
                            <div key={label}>
                              <div className="flex justify-between text-sm mb-1.5 items-center">
                                <span className="font-medium flex items-center gap-1.5 text-gray-700" >
                                  <FontAwesomeIcon icon={icon} className="text-gray-400 text-xs" />
                                  {label}
                                </span>
                                <span className={`font-semibold tabular-nums ${
                                  isReady && pct >= 80 ? 'text-red-600' : isReady && pct >= 50 ? 'text-yellow-600' : 'text-gray-700'
                                }`} >
                                  {isReady ? (Number.isInteger(value) ? value : value.toFixed(1)) + unit : '—'}
                                </span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                                {isReady ? (
                                  <div
                                    className={`${getColorClass()} h-2 rounded-full transition-all duration-500`}
                                    style={{ width: `${pct}%` }}
                                  />
                                ) : (
                                  <div className="bg-gray-300 h-2 rounded-full animate-pulse w-full" />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* System Logs */}
                <div className="bg-[#134e4a] rounded-2xl shadow-lg overflow-hidden">
                  <div className="px-6 py-4 border-b border-gray-800">
                    <h3 className="text-lg font-bold text-gray-100 flex items-center gap-2" >
                      <div className="w-8 h-8 bg-gray-700 rounded-lg flex items-center justify-center">
                        <FontAwesomeIcon icon={faInfoCircle} className="text-gray-400" />
                      </div>
                      System Logs
                    </h3>
                  </div>
                  <div className="p-4 font-mono text-xs h-80 overflow-y-auto space-y-1.5">
                    <div className="text-green-400">[{new Date().toISOString()}] INFO: System health check — all services operational</div>
                    <div className="text-blue-400">[{new Date().toISOString()}] INFO: Admin session active — {user?.email}</div>
                    <div className="text-green-400">[{new Date().toISOString()}] INFO: Database — {systemStats.databaseStatus || 'connected'}</div>
                    <div className="text-green-400">[{new Date().toISOString()}] INFO: AI model — {systemStats.aiModelStatus || 'loaded'}</div>
                    <div className="text-green-400">[{new Date().toISOString()}] INFO: System uptime — {systemStats.systemUptime || 'N/A'}</div>
                    {sysPerf.lastUpdated && (
                      <>
                        <div className="text-yellow-400">[{sysPerf.lastUpdated.toISOString()}] PERF: CPU {sysPerf.cpu?.toFixed(1)}% | MEM {sysPerf.memory?.toFixed(1)}% | DISK {sysPerf.disk?.toFixed(1)}% | NET {sysPerf.network?.toFixed(2)} Mbps</div>
                        {sysPerf.cpu >= 80 && (
                          <div className="text-red-400">[{sysPerf.lastUpdated.toISOString()}] WARN: CPU load HIGH — consider scaling resources</div>
                        )}
                        {sysPerf.memory >= 85 && (
                          <div className="text-red-400">[{sysPerf.lastUpdated.toISOString()}] WARN: Memory usage HIGH — check for memory leaks</div>
                        )}
                        {sysPerf.disk >= 90 && (
                          <div className="text-red-400">[{sysPerf.lastUpdated.toISOString()}] CRITICAL: Disk space LOW — clean up uploads folder</div>
                        )}
                      </>
                    )}
                    {sysPerf.error && (
                      <div className="text-red-400">[{new Date().toISOString()}] ERROR: Performance endpoint — {sysPerf.error}</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Statistics Tab */}
            {activeTab === 'statistics' && (
              <div className="space-y-6">
                {/* User Statistics */}
                <div className="bg-white rounded-2xl shadow-lg p-6" >
                  <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2" >
                    <div className="w-8 h-8 bg-teal-100 rounded-lg flex items-center justify-center">
                      <FontAwesomeIcon icon={faUsers} className="text-[#0d9488]" />
                    </div>
                    User Statistics
                  </h3>
                  <div className="flex flex-col lg:flex-row items-center justify-around gap-6">
                    <CircularPieChart
                      data={[
                        { label: t('active'), value: stats.users.activeUsersCount, color: '#10b981' },
                        { label: t('inactive'), value: stats.users.inactiveUsersCount, color: '#ef4444' },
                        { label: t('pendingApprovals'), value: stats.users.pendingApprovalsCount, color: '#f59e0b' },
                      ]}
                      size={220}
                      title="User Status Distribution"
                    />
                    <div className="text-center bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 min-w-[200px]">
                      <div className="text-5xl font-bold text-teal-700" >{stats.users.totalUsers}</div>
                      <div className="text-sm text-gray-600 mt-2" >Total Users</div>
                      <div className="mt-4 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600" >Active:</span>
                          <span className="font-semibold text-emerald-600" >{stats.users.activeUsersCount}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600" >Inactive:</span>
                          <span className="font-semibold text-red-600" >{stats.users.inactiveUsersCount}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600" >{t('pendingApprovals')}:</span>
                          <span className="font-semibold text-amber-600" >{stats.users.pendingApprovalsCount}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Role Distribution */}
                <div className="bg-white rounded-2xl shadow-lg p-6" >
                  <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2" >
                    <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                      <FontAwesomeIcon icon={faChartBar} className="text-indigo-600" />
                    </div>
                    Role Distribution
                  </h3>
                  <div className="flex flex-col lg:flex-row items-center justify-around gap-6">
                    <DonutPieChart
                      data={[
                        { label: t('doctor') + 's', value: stats.roles.doctorsCount, color: '#3b82f6' },
                        { label: t('nurse') + 's', value: stats.roles.nursesCount, color: '#10b981' },
                        { label: t('radiologist') + 's', value: stats.roles.radiologistsCount, color: '#06b6d4' },
                        { label: t('receptionist') + 's', value: stats.roles.receptionistsCount, color: '#f97316' },
                        { label: t('administrator') + 's', value: stats.roles.adminsCount, color: '#8b5cf6' },
                      ]}
                      size={220}
                      title="Staff Distribution by Role"
                    />
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 min-w-[200px]">
                      <div className="text-center">
                        <div className="text-5xl font-bold text-indigo-700" >{stats.users.totalUsers}</div>
                        <div className="text-sm text-gray-600 mt-2" >Total Staff</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Analysis Statistics */}
                <div className="bg-white rounded-2xl shadow-lg p-6" >
                  <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2" >
                    <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                      <FontAwesomeIcon icon={faStethoscope} className="text-red-600" />
                    </div>
                    Analysis Statistics
                  </h3>
                  <div className="flex flex-col lg:flex-row items-center justify-around gap-6">
                    <CircularPieChart
                      data={[
                        { label: t('tbPositive'), value: stats.analyses.tbPositiveCount, color: '#ef4444' },
                        { label: t('normal'), value: stats.analyses.normalCount, color: '#10b981' },
                      ]}
                      size={220}
                      title="Analysis Results Distribution"
                    />
                    <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 min-w-[200px]">
                      <div className="text-5xl font-bold text-red-600" >{stats.analyses.totalAnalysesCount}</div>
                      <div className="text-sm text-gray-600 mt-2" >Total Analyses</div>
                      <div className="mt-4 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600" >Avg Confidence:</span>
                          <span className="font-semibold text-[#0d9488]" >{stats.analyses.avgConfidence}%</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600" >Today:</span>
                          <span className="font-semibold text-blue-600" >{stats.analyses.todayAnalyses}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Approval Status Summary */}
                <div className="bg-white rounded-2xl shadow-lg p-6" >
                  <h3 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2" >
                    <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                      <FontAwesomeIcon icon={faShieldAlt} className="text-amber-600" />
                    </div>
                    Approval Status Summary
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <FontAwesomeIcon icon={faCheckCircle} className="text-green-600 text-2xl" />
                        <div className="text-3xl font-bold text-green-700" >{stats.users.approvedUsers}</div>
                      </div>
                      <div className="text-xs text-green-600 mt-1" >Approved Users</div>
                      <div className="w-full bg-green-200 rounded-full h-2 mt-3">
                        <div className="bg-green-600 h-2 rounded-full" style={{ width: `${stats.users.totalUsers > 0 ? (stats.users.approvedUsers / stats.users.totalUsers * 100) : 0}%` }}></div>
                      </div>
                      <div className="text-xs text-green-600 mt-1" >{stats.users.totalUsers > 0 ? ((stats.users.approvedUsers / stats.users.totalUsers) * 100).toFixed(1) : 0}% of total</div>
                    </div>
                    <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <FontAwesomeIcon icon={faClock} className="text-amber-600 text-2xl" />
                        <div className="text-3xl font-bold text-amber-700" >{stats.users.pendingApprovalsCount}</div>
                      </div>
                      <div className="text-xs text-amber-600 mt-1" >{t('pendingApprovals')} Approvals</div>
                      <div className="w-full bg-amber-200 rounded-full h-2 mt-3">
                        <div className="bg-amber-600 h-2 rounded-full" style={{ width: `${stats.users.totalUsers > 0 ? (stats.users.pendingApprovalsCount / stats.users.totalUsers * 100) : 0}%` }}></div>
                      </div>
                      <div className="text-xs text-amber-600 mt-1" >{stats.users.totalUsers > 0 ? ((stats.users.pendingApprovalsCount / stats.users.totalUsers) * 100).toFixed(1) : 0}% of total</div>
                    </div>
                    <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <FontAwesomeIcon icon={faTimesCircle} className="text-red-600 text-2xl" />
                        <div className="text-3xl font-bold text-red-700" >{stats.users.rejectedUsers}</div>
                      </div>
                      <div className="text-xs text-red-600 mt-1" >Rejected Users</div>
                      <div className="w-full bg-red-200 rounded-full h-2 mt-3">
                        <div className="bg-red-600 h-2 rounded-full" style={{ width: `${stats.users.totalUsers > 0 ? (stats.users.rejectedUsers / stats.users.totalUsers * 100) : 0}%` }}></div>
                      </div>
                      <div className="text-xs text-red-600 mt-1" >{stats.users.totalUsers > 0 ? ((stats.users.rejectedUsers / stats.users.totalUsers) * 100).toFixed(1) : 0}% of total</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer */}
      <footer className="bg-[#134e4a] text-teal-200 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-sm" >
            © {new Date().getFullYear()} TB Detection AI - Enterprise Administration Dashboard
          </p>
          <p className="text-xs mt-1 text-gray-600" >Southern Province, Rwanda | HIPAA Compliant</p>
        </div>
      </footer>

      {/* User Modal */}
      {showUserModal && (
        <UserFormModal
          user={selectedUser}
          onClose={() => {
            setShowUserModal(false);
            setSelectedUser(null);
          }}
          onSave={() => {
            setShowUserModal(false);
            setSelectedUser(null);
            loadUsers();
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && selectedUser && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6" >
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                <FontAwesomeIcon icon={faExclamationTriangle} className="text-red-600 text-xl" />
              </div>
              <h3 className="text-xl font-bold text-gray-900" >Confirm Deletion</h3>
            </div>
            <p className="text-gray-600 mb-6" >
              Are you sure you want to delete user <strong className="text-gray-900">{selectedUser.name}</strong>?
              This action cannot be undone and will permanently remove all user data.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setSelectedUser(null);
                }}
                className="flex-1 bg-gray-100 text-gray-700 hover:bg-gray-200 px-4 py-2.5 rounded-xl transition-colors font-medium"
                
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteUser}
                className="flex-1 bg-red-600 text-white hover:bg-red-700 px-4 py-2.5 rounded-xl transition-colors font-medium"
                
              >
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// User Form Modal Component
const UserFormModal = ({ user, onClose, onSave }) => {
  const toast = useToast();
  const { t } = useLanguage();
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    role: user?.role || 'doctor',
    department: user?.department || '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [showCpw, setShowCpw] = useState(false);

  const isEdit = Boolean(user);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const validate = () => {
    const e = {};
    if (!formData.name.trim()) e.name = 'Full name is required';
    if (!formData.email.trim()) e.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email))
      e.email = 'Enter a valid email address';
    if (!formData.department) e.department = 'Please select a department';
    if (!isEdit) {
      if (!formData.password) e.password = 'Password is required';
      else if (formData.password.length < 8) e.password = 'Minimum 8 characters';
      if (formData.password !== formData.confirmPassword)
        e.confirmPassword = 'Passwords do not match';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      if (isEdit) {
        const res = await apiService.put(`/admin/users/${user.id}`, {
          name: formData.name,
          email: formData.email,
          role: formData.role,
          department: formData.department,
        });
        if (res.success) {
          toast.success('User updated successfully');
          onSave();
        } else {
          toast.error(res.error || 'Failed to update user');
        }
      } else {
        const res = await apiService.post('/admin/users', {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
          department: formData.department,
        });
        if (res.success) {
          toast.success(res.message || 'User created successfully');
          onSave();
        } else {
          toast.error(res.error || 'Failed to create user');
        }
      }
    } catch (err) {
      toast.error(err.error || err.message || 'Failed to save user');
    } finally {
      setSubmitting(false);
    }
  };

  const ROLES = [
    { value: 'doctor', label: t('doctor'), color: 'blue' },
    { value: 'nurse', label: t('nurse'), color: 'green' },
    { value: 'radiologist', label: t('radiologist'), color: 'cyan' },
    { value: 'receptionist', label: t('receptionist'), color: 'orange' },
    { value: 'admin', label: t('administrator'), color: 'purple' },
  ];

  const DEPARTMENTS = [
    { value: 'emergency', label: t('emergency') },
    { value: 'radiology', label: t('radiology') },
    { value: 'pulmonology', label: t('pulmonology') },
    { value: 'infectious_disease', label: t('infectiousDisease') },
    { value: 'laboratory', label: t('laboratory') },
    { value: 'administration', label: t('administration') },
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()} >
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                <FontAwesomeIcon icon={isEdit ? faEdit : faUserPlus} className="text-white" />
              </div>
              <div>
                <h2 className="text-white font-bold text-lg" >
                  {isEdit ? 'Edit User Account' : 'Add New User'}
                </h2>
                <p className="text-teal-200 text-xs mt-0.5" >
                  {isEdit ? `Editing: ${user.name}` : 'Account will be immediately active'}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors">
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>
        </div>

        {/* Body */}
        <form id="userForm" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5" >Full Name *</label>
              <input type="text" name="name" value={formData.name} onChange={handleChange}
                placeholder="Dr. Jane Doe" className="w-full px-3 py-2.5 border rounded-lg text-sm outline-none transition-all focus:ring-2 focus:ring-purple-500 focus:border-purple-400 border-gray-200" />
              {errors.name && <p className="text-red-500 text-xs mt-1" >{errors.name}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5" >Email Address *</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange}
                placeholder="jane@hospital.rw" className="w-full px-3 py-2.5 border rounded-lg text-sm outline-none transition-all focus:ring-2 focus:ring-purple-500 focus:border-purple-400 border-gray-200" />
              {errors.email && <p className="text-red-500 text-xs mt-1" >{errors.email}</p>}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5" >Role *</label>
                <select name="role" value={formData.role} onChange={handleChange} className="w-full px-3 py-2.5 border rounded-lg text-sm outline-none transition-all focus:ring-2 focus:ring-purple-500 focus:border-purple-400 border-gray-200 bg-white">
                  {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5" >Department *</label>
                <select name="department" value={formData.department} onChange={handleChange} className="w-full px-3 py-2.5 border rounded-lg text-sm outline-none transition-all focus:ring-2 focus:ring-purple-500 focus:border-purple-400 border-gray-200 bg-white">
                  <option value="">Select...</option>
                  {DEPARTMENTS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
                {errors.department && <p className="text-red-500 text-xs mt-1" >{errors.department}</p>}
              </div>
            </div>
          </div>

          {!isEdit && (
            <>
              <div className="border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3" >Set Password</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5" >Password *</label>
                    <div className="relative">
                      <input type={showPw ? 'text' : 'password'} name="password" value={formData.password}
                        onChange={handleChange} placeholder="Min. 8 characters" className="w-full px-3 py-2.5 border rounded-lg text-sm outline-none transition-all focus:ring-2 focus:ring-purple-500 focus:border-purple-400 border-gray-200 pr-9" />
                      <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <FontAwesomeIcon icon={showPw ? faEyeSlash : faEye} />
                      </button>
                    </div>
                    {errors.password && <p className="text-red-500 text-xs mt-1" >{errors.password}</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5" >Confirm Password *</label>
                    <div className="relative">
                      <input type={showCpw ? 'text' : 'password'} name="confirmPassword" value={formData.confirmPassword}
                        onChange={handleChange} placeholder="Re-enter password" className="w-full px-3 py-2.5 border rounded-lg text-sm outline-none transition-all focus:ring-2 focus:ring-purple-500 focus:border-purple-400 border-gray-200 pr-9" />
                      <button type="button" onClick={() => setShowCpw(!showCpw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <FontAwesomeIcon icon={showCpw ? faEyeSlash : faEye} />
                      </button>
                    </div>
                    {formData.confirmPassword && formData.password === formData.confirmPassword && (
                      <p className="text-green-600 text-xs mt-1 flex items-center gap-1" ><FontAwesomeIcon icon={faCheckCircle} /> Passwords match</p>
                    )}
                    {errors.confirmPassword && <p className="text-red-500 text-xs mt-1" >{errors.confirmPassword}</p>}
                  </div>
                </div>
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2.5 text-xs text-blue-700 flex items-start gap-2" >
                <FontAwesomeIcon icon={faInfoCircle} className="mt-0.5 flex-shrink-0" />
                <span>User can change password later via Forgot Password feature.</span>
              </div>
            </>
          )}
        </form>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t bg-gray-50 flex-shrink-0">
          <button type="button" onClick={onClose} disabled={submitting} className="flex-1 bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50" >
            Cancel
          </button>
          <button type="submit" form="userForm" disabled={submitting} className="flex-1 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm disabled:opacity-50 flex items-center justify-center gap-2" >
            {submitting ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> {isEdit ? 'Saving...' : 'Creating...'}</>
            ) : (
              <><FontAwesomeIcon icon={isEdit ? faEdit : faUserPlus} /> {isEdit ? 'Save Changes' : 'Create User'}</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;