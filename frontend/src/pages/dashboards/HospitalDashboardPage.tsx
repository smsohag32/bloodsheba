import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowLeftRight, PackageMinus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type DataTableColumn } from '@/components/data-table/DataTable';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  type BloodComponent,
  type BloodGroup,
} from '@/lib/constants';
import { formatDate, getApiErrorMessage } from '@/lib/utils';
import {
  useAddBankInventoryMutation,
  useGetBankAlertsQuery,
  useIssueFefoMutation,
  useListBankInventoryQuery,
  useListBloodBanksQuery,
  useTransferStockMutation,
  type InventoryUnitItem,
} from '@/store/api';

/**
 * Hospital & Blood Bank inventory workspace supporting confidential batch tracking,
 * First-Expiry-First-Out (FEFO) issuing, expiry alerts, and inter-hospital transfers.
 */
export function HospitalDashboardPage() {
  const { data: banksRes } = useListBloodBanksQuery();
  const banks = banksRes?.data.items ?? [];

  const [selectedBankId, setSelectedBankId] = useState<number | null>(null);
  const [activeSheet, setActiveSheet] = useState<'add' | 'fefo' | 'transfer' | null>(null);

  useEffect(() => {
    if (!selectedBankId && banks.length > 0) {
      setSelectedBankId(banks[0]!.id);
    }
  }, [banks, selectedBankId]);

  const {
    data: inventoryRes,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useListBankInventoryQuery(selectedBankId ?? 0, { skip: !selectedBankId });
  const { data: alertsRes } = useGetBankAlertsQuery(selectedBankId ?? 0, {
    skip: !selectedBankId,
  });

  const [addStock, { isLoading: adding }] = useAddBankInventoryMutation();
  const [issueFefo, { isLoading: issuing }] = useIssueFefoMutation();
  const [transferStock, { isLoading: transferring }] = useTransferStockMutation();

  // Add stock form state
  const [bagNumber, setBagNumber] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent>('whole_blood');
  const [quantity, setQuantity] = useState('1');
  const [collectedAt, setCollectedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [expiresAt, setExpiresAt] = useState(() => {
    const dt = new Date(Date.now() + 35 * 24 * 60 * 60 * 1000);
    return dt.toISOString().slice(0, 10);
  });

  // FEFO form state
  const [fefoGroup, setFefoGroup] = useState<BloodGroup>('O+');
  const [fefoComponent, setFefoComponent] = useState<BloodComponent>('whole_blood');
  const [fefoUnits, setFefoUnits] = useState('1');

  // Transfer form state
  const [targetBankId, setTargetBankId] = useState<string>('');
  const [transferUnitId, setTransferUnitId] = useState<string>('');

  const units = inventoryRes?.data.items ?? [];
  const alerts = alertsRes?.data;

  async function handleAddStock(e: FormEvent) {
    e.preventDefault();
    if (!selectedBankId) return;
    try {
      await addStock({
        bankId: selectedBankId,
        bagNumber: bagNumber.trim(),
        bloodGroup,
        component,
        quantity: Math.max(1, Number.parseInt(quantity, 10) || 1),
        collectedAt: new Date(collectedAt).toISOString(),
        expiresAt: new Date(expiresAt).toISOString(),
      }).unwrap();
      toast.success('Blood unit added to inventory');
      setBagNumber('');
      setActiveSheet(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not add stock'));
    }
  }

  async function handleIssueFefo(e: FormEvent) {
    e.preventDefault();
    if (!selectedBankId) return;
    try {
      const res = await issueFefo({
        bankId: selectedBankId,
        bloodGroup: fefoGroup,
        component: fefoComponent,
        units: Math.max(1, Number.parseInt(fefoUnits, 10) || 1),
      }).unwrap();
      toast.success(`Issued ${res.data.issuedUnits.length} unit(s) in FEFO order`);
      setActiveSheet(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'FEFO issue failed'));
    }
  }

  async function handleTransfer(e: FormEvent) {
    e.preventDefault();
    if (!selectedBankId || !targetBankId || !transferUnitId) return;
    try {
      await transferStock({
        bankId: selectedBankId,
        targetBloodBankId: Number(targetBankId),
        unitIds: [Number(transferUnitId)],
      }).unwrap();
      toast.success('Stock unit transferred');
      setTransferUnitId('');
      setActiveSheet(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Transfer failed'));
    }
  }

  const columns = useMemo<DataTableColumn<InventoryUnitItem>[]>(
    () => [
      {
        key: 'bag',
        header: 'Bag #',
        cellClassName: 'font-mono text-xs',
        cell: (row) => row.bagNumber,
      },
      {
        key: 'blood',
        header: 'Blood & Component',
        cell: (row) => (
          <div className="flex items-center gap-2">
            <Badge>{row.bloodGroup}</Badge>
            <span className="text-xs text-muted-foreground">{row.component.replace('_', ' ')}</span>
          </div>
        ),
      },
      {
        key: 'qty',
        header: 'Units',
        cellClassName: 'tabular-nums',
        cell: (row) => row.quantity,
      },
      {
        key: 'collected',
        header: 'Collected',
        cellClassName: 'text-xs text-muted-foreground tabular-nums',
        cell: (row) => formatDate(row.collectedAt),
      },
      {
        key: 'expires',
        header: 'Expires',
        cellClassName: 'text-xs tabular-nums',
        cell: (row) => formatDate(row.expiresAt),
      },
      {
        key: 'status',
        header: 'Status',
        cell: (row) => (
          <Badge
            variant={
              row.status === 'available'
                ? 'success'
                : row.status === 'expired' || row.status === 'discarded'
                  ? 'destructive'
                  : 'secondary'
            }
          >
            {row.status}
          </Badge>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hospital Blood Inventory"
        actions={
          <>
            <Button
              type="button"
              size="sm"
              disabled={!selectedBankId}
              onClick={() => setActiveSheet('add')}
            >
              <Plus className="h-4 w-4" />
              Add Stock
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedBankId}
              onClick={() => setActiveSheet('fefo')}
            >
              <PackageMinus className="h-4 w-4" />
              Issue (FEFO)
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedBankId || banks.length < 2}
              onClick={() => setActiveSheet('transfer')}
            >
              <ArrowLeftRight className="h-4 w-4" />
              Transfer
            </Button>
          </>
        }
      />

      {alerts && (alerts.expiringSoon.length > 0 || alerts.lowStock.length > 0) ? (
        <Alert variant="warning">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>{alerts.expiringSoon.length}</strong> unit(s) expiring within 7 days ·{' '}
              <strong>{alerts.lowStock.length}</strong> blood group/component pair(s) at low stock.
            </span>
          </div>
        </Alert>
      ) : null}

      <DataTable
        title="Facility Stock Ledger"
        subtitle="Confidential batch-level inventory sorted by earliest expiry (FEFO)."
        columns={columns}
        data={units}
        rowKey={(row) => row.id}
        filters={
          banks.length > 0 ? (
            <Select
              value={selectedBankId ? String(selectedBankId) : undefined}
              onValueChange={(v) => setSelectedBankId(Number(v))}
            >
              <SelectTrigger className="w-[240px]">
                <SelectValue placeholder="Select Blood Bank" />
              </SelectTrigger>
              <SelectContent>
                {banks.map((b) => (
                  <SelectItem key={b.id} value={String(b.id)}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null
        }
        isLoading={isLoading}
        isFetching={isFetching}
        error={error ? getApiErrorMessage(error, 'Facility manager access required to view batch inventory') : null}
        onRetry={() => void refetch()}
        emptyTitle="No inventory units recorded"
        emptyDescription="Add blood units to begin FEFO tracking and expiry alerts."
      />

      <Sheet open={activeSheet === 'add'} onOpenChange={(open) => !open && setActiveSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Add Blood Stock Unit</SheetTitle>
            <SheetDescription>Record bag number, component, and collection/expiry dates.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleAddStock} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="bag-no">Bag Number</Label>
                <Input
                  id="bag-no"
                  required
                  value={bagNumber}
                  onChange={(e) => setBagNumber(e.target.value)}
                  placeholder="BAG-2026-0042"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bag-qty">Quantity</Label>
                <Input
                  id="bag-qty"
                  type="number"
                  min={1}
                  max={100}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Blood Group</Label>
                <Select value={bloodGroup} onValueChange={(v) => setBloodGroup(v as BloodGroup)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BLOOD_GROUPS.map((bg) => (
                      <SelectItem key={bg} value={bg}>{bg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Component</Label>
                <Select value={component} onValueChange={(v) => setComponent(v as BloodComponent)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BLOOD_COMPONENTS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="collected-at">Collected Date</Label>
                <Input
                  id="collected-at"
                  type="date"
                  required
                  value={collectedAt}
                  onChange={(e) => setCollectedAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="expires-at">Expiry Date</Label>
                <Input
                  id="expires-at"
                  type="date"
                  required
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setActiveSheet(null)}>Cancel</Button>
              <Button type="submit" disabled={adding}>{adding ? 'Saving...' : 'Add Unit'}</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={activeSheet === 'fefo'} onOpenChange={(open) => !open && setActiveSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Issue Blood Units (FEFO)</SheetTitle>
            <SheetDescription>
              Automatically selects and issues the earliest-expiring non-expired units first.
            </SheetDescription>
          </SheetHeader>
          <form onSubmit={handleIssueFefo} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Blood Group</Label>
                <Select value={fefoGroup} onValueChange={(v) => setFefoGroup(v as BloodGroup)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BLOOD_GROUPS.map((bg) => (
                      <SelectItem key={bg} value={bg}>{bg}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Component</Label>
                <Select value={fefoComponent} onValueChange={(v) => setFefoComponent(v as BloodComponent)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {BLOOD_COMPONENTS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fefo-units">Units to Issue</Label>
              <Input
                id="fefo-units"
                type="number"
                min={1}
                max={20}
                value={fefoUnits}
                onChange={(e) => setFefoUnits(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setActiveSheet(null)}>Cancel</Button>
              <Button type="submit" disabled={issuing}>{issuing ? 'Issuing...' : 'Issue Units'}</Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet open={activeSheet === 'transfer'} onOpenChange={(open) => !open && setActiveSheet(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Inter-Hospital Stock Transfer</SheetTitle>
            <SheetDescription>Move an available blood unit to another registered blood bank.</SheetDescription>
          </SheetHeader>
          <form onSubmit={handleTransfer} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Destination Blood Bank</Label>
              <Select value={targetBankId} onValueChange={setTargetBankId}>
                <SelectTrigger><SelectValue placeholder="Choose destination facility" /></SelectTrigger>
                <SelectContent>
                  {banks
                    .filter((b) => b.id !== selectedBankId)
                    .map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Available Unit</Label>
              <Select value={transferUnitId} onValueChange={setTransferUnitId}>
                <SelectTrigger><SelectValue placeholder="Select bag to transfer" /></SelectTrigger>
                <SelectContent>
                  {units
                    .filter((u) => u.status === 'available')
                    .map((u) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.bagNumber} · {u.bloodGroup} ({formatDate(u.expiresAt)})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setActiveSheet(null)}>Cancel</Button>
              <Button type="submit" disabled={transferring || !targetBankId || !transferUnitId}>
                {transferring ? 'Transferring...' : 'Confirm Transfer'}
              </Button>
            </div>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
