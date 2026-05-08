import React, { useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Plus, FileText, Calendar, User, Trash2, Filter, Folder, ChevronRight, ArrowUp, ArrowDown, Edit2, FolderPlus, LogOut, Settings, MoreVertical } from 'lucide-react';
import { format } from 'date-fns';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';

export default function SOPList() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const userCompanyId = user?.company_id;

  const urlSection = new URLSearchParams(window.location.search).get('section');
  const [activeSection, setActiveSection] = useState(urlSection || 'sops');

  const { data: departments = [] } = useQuery({
    queryKey: ['departments', userCompanyId],
    queryFn: async () => {
      if (!userCompanyId) return [];
      const depts = await base44.entities.Department.filter({ company_id: userCompanyId });
      
      const existingWorkOrders = await base44.entities.WorkOrder.filter({ company_id: userCompanyId });
      const defaultWorkOrdersNeeded = depts.filter(dept => {
        const defaultName = `Miscellaneous (${dept.name})`;
        return !existingWorkOrders.some(wo => wo.name === defaultName);
      });
      
      if (defaultWorkOrdersNeeded.length > 0) {
        await Promise.all(
          defaultWorkOrdersNeeded.map(dept =>
            base44.entities.WorkOrder.create({
              name: `Miscellaneous (${dept.name})`,
              department: dept.name,
              is_default: true,
              company_id: userCompanyId
            })
          )
        );
        queryClient.invalidateQueries({ queryKey: ['workOrders', userCompanyId] });
      }
      
      return depts;
    },
    enabled: !!userCompanyId
  });

  const { data: workOrders = [] } = useQuery({
    queryKey: ['workOrders', userCompanyId],
    queryFn: async () => {
      if (!userCompanyId) return [];
      return base44.entities.WorkOrder.filter({ company_id: userCompanyId });
    },
    enabled: !!userCompanyId
  });

  const [folderTypeFilter, setFolderTypeFilter] = useState('all');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [sopToDelete, setSopToDelete] = useState(null);
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [allGroups, setAllGroups] = useState([]);
  const [expandedFolders, setExpandedFolders] = useState({});
  const [editingGroup, setEditingGroup] = useState(null);
  const [editGroupName, setEditGroupName] = useState('');
  const [newWorkOrderDialogOpen, setNewWorkOrderDialogOpen] = useState(false);
  const [newWorkOrderName, setNewWorkOrderName] = useState('');
  const [manageDepartmentsOpen, setManageDepartmentsOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState(null);
  const [newDepartmentName, setNewDepartmentName] = useState('');
  const [newTestCampaignDialogOpen, setNewTestCampaignDialogOpen] = useState(false);
  const [newTestCampaignName, setNewTestCampaignName] = useState('');
  const [editWorkOrderDept, setEditWorkOrderDept] = useState('');
  const [editWorkOrderIsTestCampaign, setEditWorkOrderIsTestCampaign] = useState(false);

  const { data: sops, isLoading } = useQuery({
    queryKey: ['sops', userCompanyId],
    queryFn: async () => {
      if (!userCompanyId) return [];
      const allSops = await base44.entities.SOP.filter({ company_id: userCompanyId }, '-updated_date');
      const groups = [...new Set(allSops.map(s => s.group).filter(Boolean))].sort();
      setAllGroups(groups);
      return allSops;
    },
    initialData: [],
    enabled: !!userCompanyId
  });

  // Masters query — always called, only rendered when activeSection === 'masters'
  const { data: masters = [], isLoading: mastersLoading } = useQuery({
    queryKey: ['masters', userCompanyId],
    queryFn: async () => {
      if (!userCompanyId) return [];
      const allSops = await base44.entities.SOP.filter({ company_id: userCompanyId });
      return allSops.filter(s => s.type === 'Master');
    },
    enabled: !!userCompanyId
  });

  const deleteMutation = useMutation({
    mutationFn: (sopId) => base44.entities.SOP.delete(sopId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sops'] });
      queryClient.invalidateQueries({ queryKey: ['masters'] });
      toast.success('Deleted successfully');
      setDeleteDialogOpen(false);
      setSopToDelete(null);
    },
    onError: () => {
      toast.error('Failed to delete');
    }
  });

  const deleteWorkOrderMutation = useMutation({
    mutationFn: (workOrderId) => base44.entities.WorkOrder.delete(workOrderId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workOrders', userCompanyId] });
      toast.success('Work order deleted successfully');
    },
    onError: () => {
      toast.error('Failed to delete work order');
    }
  });

  const handleDeleteClick = (sop, e) => {
    e.preventDefault();
    e.stopPropagation();
    setSopToDelete(sop);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (sopToDelete) {
      deleteMutation.mutate(sopToDelete.id);
    }
  };

  const handleDeleteWorkOrder = async (workOrder, sopsList) => {
    if (workOrder.is_default) {
      toast.error('Cannot delete default work orders');
      return;
    }
    if (sopsList.length > 0) {
      toast.error('Cannot delete work order with SOPs');
      return;
    }
    deleteWorkOrderMutation.mutate(workOrder.id);
  };

  const moveSopInGroup = async (groupName, sopIndex, direction) => {
    const sopsList = orderedGroups[groupName];
    if (direction === 'up' && sopIndex === 0) return;
    if (direction === 'down' && sopIndex === sopsList.length - 1) return;

    const currentSop = sopsList[sopIndex];
    const targetIndex = direction === 'up' ? sopIndex - 1 : sopIndex + 1;
    const targetSop = sopsList[targetIndex];

    try {
      await Promise.all([
        base44.entities.SOP.update(currentSop.id, {
          order: targetSop.order || targetIndex
        }),
        base44.entities.SOP.update(targetSop.id, {
          order: currentSop.order || sopIndex
        })
      ]);
      
      queryClient.invalidateQueries({ queryKey: ['sops'] });
      toast.success('Order updated');
    } catch (error) {
      toast.error('Failed to update order');
    }
  };

  const handleSaveWorkOrder = async (oldName, newName, newDept) => {
    if (!newName.trim()) {
      setEditingGroup(null);
      return;
    }

    try {
      const workOrder = workOrders.find(wo => wo.name === oldName);
      const sopsToUpdate = sops.filter(s => s.group === oldName);
      
      const nameChanged = newName !== oldName;
      const deptChanged = newDept !== (workOrder?.department || '');
      const testCampaignChanged = editWorkOrderIsTestCampaign !== !!workOrder?.is_test_campaign;
      
      if (!nameChanged && !deptChanged && !testCampaignChanged) {
        setEditingGroup(null);
        setEditGroupName('');
        setEditWorkOrderDept('');
        return;
      }
      
      await Promise.all([
        workOrder ? 
          base44.entities.WorkOrder.update(workOrder.id, { 
            name: newName, 
            department: newDept || undefined,
            is_test_campaign: editWorkOrderIsTestCampaign
          }) :
          base44.entities.WorkOrder.create({
            name: newName,
            department: newDept || undefined,
            is_test_campaign: editWorkOrderIsTestCampaign,
            company_id: userCompanyId
          }),
        ...(nameChanged || deptChanged ? sopsToUpdate.map(sop => 
          base44.entities.SOP.update(sop.id, { 
            ...(nameChanged ? { group: newName } : {}),
            ...(deptChanged ? { department: newDept || undefined } : {})
          })
        ) : [])
      ]);
      
      queryClient.invalidateQueries({ queryKey: ['workOrders'] });
      queryClient.invalidateQueries({ queryKey: ['sops'] });
      toast.success('Work order updated');
      setEditingGroup(null);
      setEditGroupName('');
      setEditWorkOrderDept('');
    } catch (error) {
      toast.error('Failed to update work order');
    }
  };

  const handleAddDepartment = async () => {
    if (!newDepartmentName.trim()) {
      toast.error('Please enter a department name');
      return;
    }

    try {
      await base44.entities.Department.create({
        name: newDepartmentName,
        company_id: userCompanyId
      });
      
      await base44.entities.WorkOrder.create({
        name: `Miscellaneous (${newDepartmentName})`,
        department: newDepartmentName,
        is_default: true,
        company_id: userCompanyId
      });
      
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      queryClient.invalidateQueries({ queryKey: ['workOrders'] });
      setNewDepartmentName('');
      toast.success('Department added');
    } catch (error) {
      toast.error('Failed to add department');
    }
  };

  const handleUpdateDepartment = async (id, newName) => {
    if (!newName.trim()) {
      toast.error('Please enter a department name');
      return;
    }

    try {
      await base44.entities.Department.update(id, { name: newName });
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      setEditingDepartment(null);
      toast.success('Department updated');
    } catch (error) {
      toast.error('Failed to update department');
    }
  };

  const handleDeleteDepartment = async (id) => {
    try {
      await base44.entities.Department.delete(id);
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success('Department deleted');
    } catch (error) {
      toast.error('Failed to delete department');
    }
  };

  const handleCreateTestCampaign = async () => {
    if (!newTestCampaignName.trim()) {
      toast.error('Please enter a test campaign name');
      return;
    }
    try {
      await base44.entities.WorkOrder.create({
        name: newTestCampaignName,
        department: departmentFilter !== 'all' ? departmentFilter : undefined,
        company_id: userCompanyId,
        is_test_campaign: true
      });
      queryClient.invalidateQueries({ queryKey: ['workOrders'] });
      queryClient.invalidateQueries({ queryKey: ['sops'] });
      toast.success('Test campaign created');
      setNewTestCampaignDialogOpen(false);
      setNewTestCampaignName('');
      setExpandedFolders(prev => ({ ...prev, [newTestCampaignName]: true }));
    } catch (error) {
      toast.error('Failed to create test campaign');
    }
  };

  const handleCreateWorkOrder = async () => {
    if (!newWorkOrderName.trim()) {
      toast.error('Please enter a work order name');
      return;
    }

    if (allGroups.includes(newWorkOrderName)) {
      toast.error('Work order already exists');
      return;
    }

    try {
      await base44.entities.WorkOrder.create({
        name: newWorkOrderName,
        department: departmentFilter !== 'all' ? departmentFilter : undefined,
        company_id: userCompanyId
      });
      queryClient.invalidateQueries({ queryKey: ['workOrders'] });
      queryClient.invalidateQueries({ queryKey: ['sops'] });
      toast.success('Work order created');
      setNewWorkOrderDialogOpen(false);
      setNewWorkOrderName('');
      setExpandedFolders(prev => ({ ...prev, [newWorkOrderName]: true }));
    } catch (error) {
      toast.error('Failed to create work order');
    }
  };

  const getFilteredGroups = () => {
    if (departmentFilter === 'all') {
      return allGroups;
    }
    return [...new Set(
      sops
        .filter(s => s.department === departmentFilter && s.group)
        .map(s => s.group)
    )].sort();
  };

  const getOrderedSops = () => {
    let filtered = sops;
    
    if (departmentFilter !== 'all') {
      filtered = filtered.filter(sop => {
        if (sop.department === departmentFilter) return true;
        const workOrder = workOrders.find(wo => wo.name === sop.group);
        return workOrder?.department === departmentFilter;
      });
    }

    const grouped = filtered.filter(s => s.group);
    const ungrouped = filtered.filter(s => !s.group).sort((a, b) => 
      new Date(b.created_date) - new Date(a.created_date)
    );

    const groupedByName = {};
    grouped.forEach(sop => {
      if (!groupedByName[sop.group]) {
        groupedByName[sop.group] = [];
      }
      groupedByName[sop.group].push(sop);
    });

    const orderedGroups = {};
    
    const filteredWorkOrders = workOrders.filter(wo => {
      if (departmentFilter !== 'all' && wo.department !== departmentFilter) return false;
      if (activeSection === 'sops' && wo.is_test_campaign) return false;
      if (activeSection === 'test-plans' && !wo.is_test_campaign) return false;
      return true;
    });
    
    filteredWorkOrders
      .filter(wo => folderTypeFilter === 'all' || (folderTypeFilter === 'test_campaign' ? wo.is_test_campaign : !wo.is_test_campaign))
      .sort((a, b) => (a.is_default ? 1 : 0) - (b.is_default ? 1 : 0))
      .forEach(wo => {
        orderedGroups[wo.name] = groupedByName[wo.name] || [];
      });

    Object.keys(orderedGroups).forEach(groupName => {
      orderedGroups[groupName] = orderedGroups[groupName].sort((a, b) => {
        const orderA = a.order !== undefined ? a.order : new Date(a.created_date).getTime();
        const orderB = b.order !== undefined ? b.order : new Date(b.created_date).getTime();
        return orderA - orderB;
      });
    });

    return { orderedGroups, ungrouped };
  };

  const { orderedGroups, ungrouped } = getOrderedSops();

  return (
    <div className="min-h-screen bg-black p-6">
      <div className="max-w-7xl mx-auto">
        {/* Section Tabs */}
        <div className="flex gap-2 mb-6">
          {[
            { id: 'sops', label: 'SOPs' },
            { id: 'test-plans', label: 'Test Plans' },
            { id: 'masters', label: 'Masters' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id)}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-colors ${
                activeSection === tab.id
                  ? 'bg-white text-black'
                  : 'bg-zinc-900 text-gray-400 hover:text-white border border-zinc-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Header */}
        <div className="mb-6 flex justify-between items-start">
          <div>
            <h1 className="text-4xl font-bold text-white tracking-tight">
              {activeSection === 'sops' && 'Standard Operating Procedures'}
              {activeSection === 'test-plans' && 'Test Plans'}
              {activeSection === 'masters' && 'Masters'}
            </h1>
            <p className="text-gray-400 mt-2">
              {user?.company_name && <span className="text-blue-400 font-medium">{user.company_name}</span>}
              {user?.company_name && ' · '}
              {user?.full_name}
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-gray-400 hover:text-white hover:bg-zinc-800"
              >
                <MoreVertical className="w-5 h-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-zinc-900 border-zinc-800">
              <DropdownMenuItem
                onClick={() => setManageDepartmentsOpen(true)}
                className="text-white hover:bg-zinc-800 cursor-pointer"
              >
                <Settings className="w-4 h-4 mr-2" />
                Manage Departments
              </DropdownMenuItem>
              {user?.role === 'admin' && (
                <DropdownMenuItem
                  onClick={() => navigate('/company-settings')}
                  className="text-white hover:bg-zinc-800 cursor-pointer"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Company Settings
                </DropdownMenuItem>
              )}
              {user?.role === 'admin' && (
                <DropdownMenuItem
                  onClick={() => navigate('/admin')}
                  className="text-white hover:bg-zinc-800 cursor-pointer"
                >
                  <User className="w-4 h-4 mr-2" />
                  Admin Panel
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => { logout(); navigate('/login'); }}
                className="text-white hover:bg-zinc-800 cursor-pointer"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Button and Filter */}
        {activeSection === 'masters' ? (
          <div className="flex justify-between items-center mb-4">
            <Button
              className="bg-white text-black hover:bg-gray-200 font-semibold text-xs md:text-sm px-3 md:px-4"
              onClick={() => navigate(createPageUrl('SOPEditor') + '?type=Master')}
            >
              <Plus className="w-4 h-4 md:w-5 md:h-5 mr-1 md:mr-2" />
              Create Master
            </Button>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-3 mb-4">
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="bg-white text-black hover:bg-gray-200 font-semibold text-xs md:text-sm px-3 md:px-4">
                    <Plus className="w-4 h-4 md:w-5 md:h-5 mr-1 md:mr-2" />
                    <span className="whitespace-nowrap">Create</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="bg-zinc-900 border-zinc-800">
                  {activeSection === 'sops' && (
                    <>
                      <DropdownMenuItem
                        onClick={() => {
                          const params = new URLSearchParams();
                          params.set('type', 'SOP');
                          if (departmentFilter !== 'all') params.set('department', departmentFilter);
                          navigate(createPageUrl('SOPEditor') + '?' + params.toString());
                        }}
                        className="text-white hover:bg-zinc-800 cursor-pointer"
                      >
                        SOP
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setNewWorkOrderDialogOpen(true)}
                        className="text-white hover:bg-zinc-800 cursor-pointer"
                      >
                        Work Order
                      </DropdownMenuItem>
                    </>
                  )}
                  {activeSection === 'test-plans' && (
                    <>
                      <DropdownMenuItem
                        onClick={() => {
                          const params = new URLSearchParams();
                          params.set('type', 'Test Plan');
                          params.set('is_test_campaign', 'true');
                          if (departmentFilter !== 'all') params.set('department', departmentFilter);
                          navigate(createPageUrl('SOPEditor') + '?' + params.toString());
                        }}
                        className="text-white hover:bg-zinc-800 cursor-pointer"
                      >
                        Test Plan
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setNewTestCampaignDialogOpen(true)}
                        className="text-white hover:bg-zinc-800 cursor-pointer"
                      >
                        Test Campaign
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <div className="flex gap-2 items-center">
              <Select value={departmentFilter} onValueChange={(value) => {
                if (value === '__manage__') {
                  setManageDepartmentsOpen(true);
                } else {
                  setDepartmentFilter(value);
                  setFolderTypeFilter('all');
                }
              }}>
                <SelectTrigger className="w-full md:w-48 bg-zinc-900 border-zinc-800 text-white">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Filter by department" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  <SelectItem value="all" className="text-white">All Departments</SelectItem>
                  {departments.map(dept => (
                    <SelectItem key={dept.id} value={dept.name} className="text-white">
                      {dept.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="__manage__" className="text-green-400 border-t border-zinc-700 mt-1 pt-1">
                    <Settings className="w-4 h-4 mr-2 inline" />
                    Manage Departments
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {/* Masters Tab Content */}
        {activeSection === 'masters' ? (
          mastersLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse bg-zinc-900 border-zinc-800">
                  <CardHeader>
                    <div className="h-6 bg-zinc-800 rounded w-3/4 mb-2"></div>
                    <div className="h-4 bg-zinc-800 rounded w-full"></div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          ) : masters.length === 0 ? (
            <Card className="bg-zinc-900 border-zinc-800">
              <CardContent className="py-16 text-center">
                <p className="text-gray-400 mb-4">No masters yet. Create one to share steps across SOPs.</p>
                <Button
                  className="bg-white text-black hover:bg-gray-200 font-semibold"
                  onClick={() => navigate(createPageUrl('SOPEditor') + '?type=Master')}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Create Master
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {masters.map(master => (
                <div key={master.id} className="relative group">
                  <Link to={createPageUrl('SOPView') + '?id=' + master.id}>
                    <Card className="bg-zinc-900 border-zinc-800 hover:border-white transition-all duration-300 cursor-pointer h-full">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h3 className="text-base font-semibold text-white leading-tight">{master.title}</h3>
                          <span className="text-xs bg-amber-900 text-amber-300 border border-amber-700 px-2 py-0.5 rounded flex-shrink-0">Master</span>
                        </div>
                        {master.description && (
                          <p className="text-sm text-gray-400 line-clamp-2 mb-3">{master.description}</p>
                        )}
                        <div className="flex items-center gap-3 text-xs text-gray-500">
                          <span>{(master.steps || []).length} step{(master.steps || []).length !== 1 ? 's' : ''}</span>
                          {master.created_date && (
                            <span>{format(new Date(master.created_date), 'MMM d, yyyy')}</span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                  <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7 bg-black border-zinc-600 text-white hover:bg-zinc-700"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        navigate(createPageUrl('SOPEditor') + '?id=' + master.id);
                      }}
                    >
                      <Edit2 className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="destructive"
                      size="icon"
                      className="h-7 w-7 bg-white text-black hover:bg-red-600 hover:text-white"
                      onClick={(e) => handleDeleteClick(master, e)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          /* SOPs / Test Plans Tab Content */
          isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map(i => (
                <Card key={i} className="animate-pulse bg-zinc-900 border-zinc-800">
                  <CardHeader>
                    <div className="h-6 bg-zinc-800 rounded w-3/4 mb-2"></div>
                    <div className="h-4 bg-zinc-800 rounded w-full"></div>
                  </CardHeader>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Work Order / Test Campaign Folders */}
              {Object.entries(orderedGroups).map(([groupName, sopsList]) => {
                const workOrder = workOrders.find(wo => wo.name === groupName);
                const workOrderDept = workOrder?.department;

                return (
                <Card key={groupName} className="bg-zinc-900 border-zinc-800">
                  <CardContent className="p-0">
                    <div className="w-full p-4 flex items-center justify-between hover:bg-zinc-800 transition-colors group">
                      <button
                        onClick={() => workOrder && navigate(`/WorkOrderPage?id=${workOrder.id}`)}
                        className="flex items-center gap-3 flex-1"
                      >
                        <Folder className="w-5 h-5 text-white" />
                        {editingGroup === groupName ? (
                          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={editGroupName}
                              onChange={(e) => setEditGroupName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveWorkOrder(groupName, editGroupName, editWorkOrderDept);
                                if (e.key === 'Escape') {
                                  setEditingGroup(null);
                                  setEditGroupName('');
                                  setEditWorkOrderDept('');
                                }
                              }}
                              className="bg-black border border-zinc-700 rounded px-2 py-1 text-white text-sm md:text-lg font-semibold"
                              autoFocus
                            />
                            <Select
                              value={editWorkOrderDept}
                              onValueChange={setEditWorkOrderDept}
                            >
                              <SelectTrigger className="h-8 w-32 bg-black border-zinc-600 text-white text-xs">
                                <SelectValue placeholder="Department" />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                <SelectItem value={null} className="text-white">None</SelectItem>
                                {departments.map(dept => (
                                  <SelectItem key={dept.id} value={dept.name} className="text-white">
                                    {dept.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={editWorkOrderIsTestCampaign ? 'test_campaign' : 'work_order'}
                              onValueChange={(v) => setEditWorkOrderIsTestCampaign(v === 'test_campaign')}
                            >
                              <SelectTrigger className="h-8 w-36 bg-black border-zinc-600 text-white text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-zinc-900 border-zinc-800">
                                <SelectItem value="work_order" className="text-white">Work Order</SelectItem>
                                <SelectItem value="test_campaign" className="text-white">Test Campaign</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              size="sm"
                              onClick={() => handleSaveWorkOrder(groupName, editGroupName, editWorkOrderDept)}
                              className="bg-white text-black hover:bg-gray-200 h-8 text-xs"
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingGroup(null);
                                setEditGroupName('');
                                setEditWorkOrderDept('');
                                setEditWorkOrderIsTestCampaign(false);
                              }}
                              className="text-white hover:bg-zinc-700 h-8 text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <h2 className="text-sm md:text-lg font-semibold text-white">{groupName}</h2>
                        )}
                        {editingGroup !== groupName && (
                          <>
                            <span className="text-sm text-gray-400 whitespace-nowrap">({sopsList.length} SOP{sopsList.length !== 1 ? 's' : ''})</span>
                            {workOrderDept && (
                              <span className="text-xs bg-zinc-700 text-gray-300 px-2 py-1 rounded">
                                {workOrderDept}
                              </span>
                            )}
                            {workOrder?.is_test_campaign ? (
                              <span className="text-xs bg-purple-900 text-purple-300 border border-purple-700 px-2 py-1 rounded whitespace-nowrap">
                                Test Campaign
                              </span>
                            ) : (
                              <span className="text-xs bg-blue-900 text-blue-300 border border-blue-700 px-2 py-1 rounded whitespace-nowrap">
                                Work Order
                              </span>
                            )}
                          </>
                        )}
                      </button>
                      <div className="flex items-center gap-2">
                        {editingGroup !== groupName && !workOrder?.is_default && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-white hover:bg-zinc-700"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingGroup(groupName);
                                setEditGroupName(groupName);
                                setEditWorkOrderDept(workOrderDept || '');
                                setEditWorkOrderIsTestCampaign(!!workOrder?.is_test_campaign);
                              }}
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            {sopsList.length === 0 && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:bg-zinc-700"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteWorkOrder(workOrder, sopsList);
                                }}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </>
                        )}
                        <button onClick={() => workOrder && navigate(`/WorkOrderPage?id=${workOrder.id}`)}>
                          <ChevronRight className="w-5 h-5 text-gray-400" />
                        </button>
                      </div>
                    </div>

                    </CardContent>
                    </Card>
                    );
                    })}

              {/* Ungrouped SOPs */}
              {ungrouped.length > 0 && (
                <div>
                  <h2 className="text-lg font-semibold text-white mb-3">Other</h2>
                  <div className="space-y-3">
                    {ungrouped.map(sop => (
                      <div key={sop.id} className="relative group">
                        <Link to={createPageUrl('SOPView') + '?id=' + sop.id}>
                          <Card className="bg-zinc-900 border-zinc-800 hover:border-white transition-all duration-300 cursor-pointer">
                            <CardContent className="p-4">
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                  <h3 className="text-lg font-semibold text-white mb-1">{sop.title}</h3>
                                  <p className="text-sm text-gray-400 line-clamp-2">
                                    {sop.description || 'No description provided'}
                                  </p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        </Link>
                        <Button
                          variant="destructive"
                          size="icon"
                          className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-white text-black hover:bg-red-600 hover:text-white"
                          onClick={(e) => handleDeleteClick(sop, e)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        )}
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{sopToDelete?.title}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* New Work Order Dialog */}
      <AlertDialog open={newWorkOrderDialogOpen} onOpenChange={setNewWorkOrderDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Create New Work Order</AlertDialogTitle>
            <AlertDialogDescription>
              {departmentFilter !== 'all' ? `Department: ${departmentFilter}` : 'Enter a name for the new work order folder.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <input
            type="text"
            value={newWorkOrderName}
            onChange={(e) => setNewWorkOrderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateWorkOrder();
            }}
            placeholder="Work order name..."
            className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2 text-white"
            autoFocus
          />
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setNewWorkOrderName('')}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCreateWorkOrder}
              className="bg-white text-black hover:bg-gray-200"
            >
              Create
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* New Test Campaign Dialog */}
      <AlertDialog open={newTestCampaignDialogOpen} onOpenChange={setNewTestCampaignDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Create New Test Campaign</AlertDialogTitle>
            <AlertDialogDescription>
              {departmentFilter !== 'all' ? `Department: ${departmentFilter}` : 'Enter a name for the new test campaign folder.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <input
            type="text"
            value={newTestCampaignName}
            onChange={(e) => setNewTestCampaignName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateTestCampaign();
            }}
            placeholder="Test campaign name..."
            className="w-full bg-zinc-900 border border-zinc-700 rounded px-3 py-2 text-white"
            autoFocus
          />
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setNewTestCampaignName('')}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCreateTestCampaign}
              className="bg-white text-black hover:bg-gray-200"
            >
              Create
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Manage Departments Dialog */}
      <AlertDialog open={manageDepartmentsOpen} onOpenChange={setManageDepartmentsOpen}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Add Department</AlertDialogTitle>
          </AlertDialogHeader>
          <div className="flex gap-2">
            <Input
              value={newDepartmentName}
              onChange={(e) => setNewDepartmentName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleAddDepartment(); }}
              placeholder="Department name..."
              className="flex-1 bg-zinc-900 border-zinc-700 text-white"
              autoFocus
            />
            <Button
              onClick={handleAddDepartment}
              className="bg-white text-black hover:bg-gray-200"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setNewDepartmentName('')}>Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
