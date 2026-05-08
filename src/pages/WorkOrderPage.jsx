import React, { useState } from 'react';


import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ArrowLeft, Plus, Trash2, ArrowUp, ArrowDown, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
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
import { toast } from 'sonner';

export default function WorkOrderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { logout } = useAuth();
  const urlParams = new URLSearchParams(window.location.search);
  const workOrderId = urlParams.get('id');

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [sopToDelete, setSopToDelete] = useState(null);

  const { data: user } = useQuery({
    queryKey: ['user'],
    queryFn: () => base44.auth.me()
  });

  const { data: workOrder, isLoading: woLoading } = useQuery({
    queryKey: ['workOrder', workOrderId],
    queryFn: async () => {
      const results = await base44.entities.WorkOrder.filter({ id: workOrderId });
      return results[0];
    },
    enabled: !!workOrderId
  });

  const { data: sops = [], isLoading: sopsLoading } = useQuery({
    queryKey: ['sops-wo', workOrderId, workOrder?.name],
    queryFn: async () => {
      if (!workOrder?.name) return [];
      const all = await base44.entities.SOP.filter({ group: workOrder.name });

      let sorted;
      if (workOrder.is_test_campaign) {
        sorted = all.sort((a, b) => (b.test_number ?? 0) - (a.test_number ?? 0));
      } else {
        sorted = all.sort((a, b) => {
          const orderA = a.order !== undefined ? a.order : new Date(a.created_date).getTime();
          const orderB = b.order !== undefined ? b.order : new Date(b.created_date).getTime();
          return orderA - orderB;
        });
      }

      // Filter by type based on work order kind
      if (workOrder.is_test_campaign) {
        return sorted.filter(sop => !sop.type || sop.type === 'Test Plan');
      } else {
        return sorted.filter(sop => !sop.type || sop.type === 'SOP');
      }
    },
    enabled: !!workOrder?.name
  });

  const deleteMutation = useMutation({
    mutationFn: (sopId) => base44.entities.SOP.delete(sopId),
    onSuccess: async () => {
      if (workOrder?.is_test_campaign && sopToDelete?.group) {
        const allSops = JSON.parse(localStorage.getItem('sop_SOP') || '[]');
        const groupSops = allSops
          .filter(s => s.group === sopToDelete.group && s.test_number != null)
          .sort((a, b) => (a.test_number ?? 0) - (b.test_number ?? 0));
        if (groupSops.length > 0) {
          const updated = allSops.map(s => {
            const idx = groupSops.findIndex(g => g.id === s.id);
            if (idx !== -1) return { ...s, test_number: idx + 1 };
            return s;
          });
          localStorage.setItem('sop_SOP', JSON.stringify(updated));
        }
      }
      queryClient.invalidateQueries({ queryKey: ['sops-wo'] });
      queryClient.invalidateQueries({ queryKey: ['sops'] });
      toast.success(workOrder?.is_test_campaign ? 'Test Plan deleted' : 'SOP deleted');
      setDeleteDialogOpen(false);
      setSopToDelete(null);
    }
  });

  const moveSop = async (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === sops.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    await Promise.all([
      base44.entities.SOP.update(sops[index].id, { order: targetIndex }),
      base44.entities.SOP.update(sops[targetIndex].id, { order: index })
    ]);
    queryClient.invalidateQueries({ queryKey: ['sops-wo'] });
  };

  const getNewSopUrl = () => {
    const base = createPageUrl('SOPEditor');
    const params = new URLSearchParams();
    params.set('group', workOrder.name);
    if (workOrder.department) params.set('department', workOrder.department);
    if (workOrder.is_test_campaign) {
      params.set('is_test_campaign', 'true');
      params.set('type', 'Test Plan');
      const nextTestNumber = Math.max(0, ...sops.map(s => s.test_number || 0)) + 1;
      params.set('test_number', String(nextTestNumber));
    } else {
      params.set('type', 'SOP');
    }
    return `${base}?${params.toString()}`;
  };

  const isLoading = woLoading || sopsLoading;

  const itemLabel = workOrder?.is_test_campaign ? 'Test Plan' : 'SOP';
  const itemLabelPlural = workOrder?.is_test_campaign
    ? `${sops.length} Test Plan${sops.length !== 1 ? 's' : ''}`
    : `${sops.length} SOP${sops.length !== 1 ? 's' : ''}`;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    );
  }

  if (!workOrder) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-center">
          <p className="mb-4">Work order not found.</p>
          <Button onClick={() => navigate(createPageUrl('SOPList'))} className="bg-white text-black hover:bg-gray-200">Back to SOPs</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black p-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="icon" className="text-white hover:bg-zinc-800" onClick={() => navigate(createPageUrl('SOPList'))}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="icon" className="text-gray-400 hover:text-white hover:bg-zinc-800" onClick={() => { logout(); navigate('/login'); }}>
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-4xl font-bold text-white tracking-tight">{workOrder.name}</h1>
            {workOrder.is_test_campaign ? (
              <span className="text-xs bg-purple-900 text-purple-300 border border-purple-700 px-2 py-1 rounded">Test Campaign</span>
            ) : (
              <span className="text-xs bg-blue-900 text-blue-300 border border-blue-700 px-2 py-1 rounded">Work Order</span>
            )}
            {workOrder.department && (
              <span className="text-xs bg-zinc-700 text-gray-300 px-2 py-1 rounded">{workOrder.department}</span>
            )}
          </div>
          <p className="text-gray-400 mb-4">{itemLabelPlural}</p>
          <Link to={getNewSopUrl()}>
            <Button className="bg-white text-black hover:bg-gray-200 font-semibold">
              <Plus className="w-5 h-5 mr-2" />
              {workOrder.is_test_campaign ? 'New Test Plan' : 'New SOP'}
            </Button>
          </Link>
        </div>

        {/* SOPs List */}
        {sops.length === 0 ? (
          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="py-16 text-center">
              <p className="text-gray-400 mb-4">No {itemLabel}s in this folder yet</p>
              <Link to={getNewSopUrl()}>
                <Button className="bg-white text-black hover:bg-gray-200 font-semibold">
                  <Plus className="w-4 h-4 mr-2" />
                  {workOrder.is_test_campaign ? 'Create First Test Plan' : 'Create First SOP'}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {sops.map((sop, index) => (
              <div key={sop.id} className="relative group">
                <Link to={createPageUrl('SOPView') + '?id=' + sop.id}>
                  <Card className="bg-zinc-900 border-zinc-800 hover:border-white transition-all duration-300 cursor-pointer">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-base font-semibold text-white">{sop.title}</h3>
                        {workOrder.is_test_campaign && sop.test_number != null && (
                          <span className="text-xs bg-zinc-700 text-gray-300 px-2 py-0.5 rounded whitespace-nowrap">#{sop.test_number}</span>
                        )}
                        {sop.created_date && (
                          <span className="text-xs text-gray-500 whitespace-nowrap">{format(new Date(sop.created_date), 'MMM d, yyyy')}</span>
                        )}
                      </div>
                      <p className="text-sm text-gray-400 line-clamp-2">{sop.description || 'No description provided'}</p>
                    </CardContent>
                  </Card>
                </Link>
                <div className="absolute top-3 right-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 bg-black border-zinc-600 text-white hover:bg-zinc-700"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); moveSop(index, 'up'); }}
                    disabled={index === 0}
                  >
                    <ArrowUp className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 bg-black border-zinc-600 text-white hover:bg-zinc-700"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); moveSop(index, 'down'); }}
                    disabled={index === sops.length - 1}
                  >
                    <ArrowDown className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="destructive"
                    size="icon"
                    className="h-8 w-8 bg-white text-black hover:bg-red-600 hover:text-white"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSopToDelete(sop); setDeleteDialogOpen(true); }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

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
            <AlertDialogAction onClick={() => deleteMutation.mutate(sopToDelete.id)} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
