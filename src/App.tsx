import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import {
  Home,
  ClipboardList,
  PlusCircle,
  Utensils,
  BarChart3,
  LogOut,
  RefreshCw,
  Plus,
  Minus,
  Users,
  Pencil,
  X,
  ChevronRight
} from 'lucide-react';
import { supabase, configured } from './lib/supabase';
import { brl, date } from './lib/utils';
import type { Product, Category, Order, Profile } from './types';

function todayInputValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function Login() {
  const [email, E] = useState('');
  const [password, P] = useState('');
  const [error, Err] = useState('');
  const [busy, B] = useState(false);
  const nav = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    B(true);
    Err('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    B(false);
    if (error) Err('E-mail ou senha inválidos.');
    else nav('/');
  }

  return (
    <div className="login">
      <form className="loginbox" onSubmit={submit}>
        <div className="logo">
          <Utensils />
        </div>
        <h1>Comanda Manager</h1>
        <p>Entre para gerenciar os pedidos do restaurante.</p>
        <label>
          E-mail
          <input
            type="email"
            value={email}
            onChange={e => E(e.target.value)}
            required
          />
        </label>
        <label>
          Senha
          <input
            type="password"
            value={password}
            onChange={e => P(e.target.value)}
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary wide" disabled={busy}>
          {busy ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}

function AppShell({
  profile,
  children
}: {
  profile: Profile;
  children: React.ReactNode;
}) {
  const nav = useNavigate();

  async function logout() {
    await supabase.auth.signOut({ scope: 'local' });
    nav('/login');
  }

  const links = [
    ['/', 'Início', Home],
    ['/pedidos', 'Pedidos', ClipboardList],
    ['/novo', 'Novo', PlusCircle],
    ...(profile.papel === 'administrador'
      ? [
          ['/produtos', 'Produtos', Utensils],
          ['/relatorios', 'Relatórios', BarChart3],
          ['/usuarios', 'Usuários', Users]
        ]
      : [])
  ] as any[];

  return (
    <>
      <header>
        <div className="brand">
          <Utensils size={19} /> Comanda <b>Manager</b>
        </div>

        <div className="user">
          {profile.nome} · {profile.papel}
          <button className="ghost" onClick={logout} title="Sair">
            <LogOut size={17} />
          </button>
        </div>
      </header>

      <main>{children}</main>

      <nav className="bottom">
        {links.map(([to, label, Icon]) => (
          <Link key={to} to={to}>
            <Icon size={19} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

function ScrollableStrip({ children }: { children: React.ReactNode }) {
  return (
    <div className="scroll-hint-wrap">
      <div className="filters-strip">{children}</div>
      <span className="scroll-hint-fade" aria-hidden="true">
        <ChevronRight size={14} />
      </span>
    </div>
  );
}

function Dashboard() {
  const [orders, S] = useState<any[]>([]);
  const [paid, P] = useState(0);

  function statusPagamento(o: any) {
    const recebido = (o.pagamentos || [])
      .filter((p: any) => p.status === 'confirmado')
      .reduce((s: number, p: any) => s + Number(p.valor), 0);

    return recebido >= Number(o.total) ? 'Pago' : 'Pagamento pendente';
  }

  async function load() {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const [{ data: o, error: orderError }, { data: p }] = await Promise.all([
      supabase
        .from('pedidos')
        .select('*, pagamentos(valor,status)')
        .gte('criado_em', start.toISOString())
        .order('criado_em', { ascending: false }),

      supabase
        .from('pagamentos')
        .select('valor')
        .eq('status', 'confirmado')
        .gte('criado_em', start.toISOString())
    ]);

    if (orderError) {
      alert('Erro ao carregar pedidos: ' + orderError.message);
      return;
    }

    S(o || []);
    P((p || []).reduce((s: number, x: any) => s + Number(x.valor), 0));
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="page">
      <div className="heading">
        <div>
          <small>VISÃO GERAL</small>
          <h1>Dashboard</h1>
          <p>Resumo do movimento de hoje.</p>
        </div>

        <button className="secondary" onClick={load}>
          <RefreshCw size={16} /> Atualizar
        </button>
      </div>

      <div className="stats">
        <Stat label="Pedidos hoje" value={String(orders.length)} />
        <Stat label="Recebido hoje" value={brl(paid)} />
        <Stat
          label="Aguardando"
          value={String(orders.filter(x => x.status === 'recebido').length)}
        />
        <Stat
          label="Em preparo"
          value={String(orders.filter(x => x.status === 'em_preparo').length)}
        />
      </div>

      <section className="panel">
        <h2>Pedidos recentes</h2>

        {orders.length ? (
          orders.slice(0, 8).map(o => (
            <div className="order" key={o.id}>
              <div className="row">
                <b>Pedido #{o.numero}</b>

                <div className="order-statuses">
                  <span className={'pill ' + o.status}>
                    {labelStatus(o.status)}
                  </span>

                  <span
                    className={
                      'payment-status ' +
                      (statusPagamento(o) === 'Pago'
                        ? 'payment-paid'
                        : 'payment-pending')
                    }
                  >
                    {statusPagamento(o)}
                  </span>
                </div>
              </div>

              <div className="order-customer">
                <span>
                  <b>Cliente:</b> {o.nome_cliente || 'Não informado'}
                </span>

                <span>
                  <b>Mesa:</b> {o.numero_mesa || 'Não informada'}
                </span>
              </div>

              <small>{date(o.criado_em)}</small>

              <div className="row">
                <b>{brl(o.total)}</b>
                <Link to={'/pedido/' + o.id}>Detalhes e pagamento →</Link>
              </div>
            </div>
          ))
        ) : (
          <p className="empty">Nenhum pedido hoje.</p>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

function labelStatus(s: string) {
  return (
    (
      {
        recebido: 'Recebido',
        em_preparo: 'Em preparo',
        pronto: 'Pronto',
        entregue: 'Entregue',
        cancelado: 'Cancelado'
      } as any
    )[s] || s
  );
}

function EditOrderModal({
  orderId,
  onClose,
  onSaved
}: {
  orderId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [orderNumber, setOrderNumber] = useState<number | string>('');
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [note, setNote] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<{ id: string; nome: string }[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('todas');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [paidAmount, setPaidAmount] = useState(0);

  useEffect(() => {
    async function loadOrderAndCatalog() {
      setLoading(true);
      const [
        { data: o, error: orderErr },
        { data: prods, error: prodErr },
        { data: cats }
      ] = await Promise.all([
        supabase
          .from('pedidos')
          .select('*, itens_pedido(*), pagamentos(valor, status)')
          .eq('id', orderId)
          .single(),
        supabase.from('produtos').select('*').eq('ativo', true).order('nome'),
        supabase.from('categorias').select('id, nome').eq('ativo', true).order('nome')
      ]);

      if (orderErr || prodErr || !o) {
        alert('Erro ao carregar dados do pedido: ' + (orderErr?.message || prodErr?.message));
        onClose();
        return;
      }

      setOrderNumber(o.numero);
      setCustomerName(o.nome_cliente || '');
      setTableNumber(o.numero_mesa || '');
      setNote(o.observacao || '');
      setProducts((prods || []) as Product[]);
      setCategories(cats || []);

      const initialCart: Record<string, number> = {};
      (o.itens_pedido || []).forEach((item: any) => {
        if (item.produto_id) {
          initialCart[item.produto_id] =
            (initialCart[item.produto_id] || 0) + Number(item.quantidade || 0);
        }
      });
      setCart(initialCart);

      const confirmedPaid = (o.pagamentos || [])
        .filter((p: any) => p.status === 'confirmado')
        .reduce((s: number, p: any) => s + Number(p.valor || 0), 0);
      setPaidAmount(confirmedPaid);

      setLoading(false);
    }

    loadOrderAndCatalog();
  }, [orderId]);

  const total = products.reduce(
    (s, p) => s + (cart[p.id] || 0) * Number(p.preco),
    0
  );

  const groupedProducts = categories
    .map(category => ({
      ...category,
      products: products.filter(p => p.categoria_id === category.id)
    }))
    .filter(category => category.products.length > 0);

  const uncategorized = products.filter(
    p => !p.categoria_id || !categories.some(c => c.id === p.categoria_id)
  );

  const visibleGroups =
    selectedCat === 'todas'
      ? groupedProducts
      : groupedProducts.filter(g => g.id === selectedCat);

  const showUncategorized =
    (selectedCat === 'todas' || selectedCat === 'sem_categoria') &&
    uncategorized.length > 0;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();

    if (!customerName.trim()) {
      alert('Informe o nome do cliente.');
      return;
    }

    if (!tableNumber.trim()) {
      alert('Informe o número da mesa.');
      return;
    }

    const selectedItems = products
      .filter(p => (cart[p.id] || 0) > 0)
      .map(p => {
        const qtd = cart[p.id];
        const preco = Number(p.preco);
        return {
          pedido_id: orderId,
          produto_id: p.id,
          nome_produto: p.nome,
          preco_unitario: preco,
          quantidade: qtd,
          subtotal: Number((preco * qtd).toFixed(2))
        };
      });

    if (!selectedItems.length) {
      alert('O pedido precisa ter pelo menos 1 item.');
      return;
    }

    if (paidAmount > total) {
      const ok = window.confirm(
        `Atenção: o novo total (${brl(total)}) é menor que o valor já pago (${brl(paidAmount)}). Deseja salvar mesmo assim?`
      );
      if (!ok) return;
    }

    setSaving(true);

    const { error: updateOrderError } = await supabase
      .from('pedidos')
      .update({
        nome_cliente: customerName.trim(),
        numero_mesa: tableNumber.trim(),
        observacao: note.trim() || null,
        total: Number(total.toFixed(2))
      })
      .eq('id', orderId);

    if (updateOrderError) {
      setSaving(false);
      alert('Erro ao atualizar pedido: ' + updateOrderError.message);
      return;
    }

    const { error: deleteItemsError } = await supabase
      .from('itens_pedido')
      .delete()
      .eq('pedido_id', orderId);

    if (deleteItemsError) {
      setSaving(false);
      alert('Erro ao atualizar itens antigos: ' + deleteItemsError.message);
      return;
    }

    const { error: insertItemsError } = await supabase
      .from('itens_pedido')
      .insert(selectedItems);

    setSaving(false);

    if (insertItemsError) {
      alert('Erro ao salvar novos itens do pedido: ' + insertItemsError.message);
      return;
    }

    onSaved();
    onClose();
  }

  return (
    <div className="modal-backdrop">
      <div className="panel modal-card">
        <div className="row" style={{ paddingTop: 0 }}>
          <div>
            <small className="section-kicker">EDITAR PEDIDO</small>
            <h2 style={{ margin: '2px 0 0' }}>Pedido #{orderNumber}</h2>
          </div>

          <button
            type="button"
            className="secondary"
            onClick={onClose}
            aria-label="Fechar"
          >
            <X size={16} /> Fechar
          </button>
        </div>

        {loading ? (
          <p className="empty">Carregando itens do pedido...</p>
        ) : (
          <form onSubmit={handleSave}>
            <div className="formgrid">
              <label>
                Nome do cliente *
                <input
                  type="text"
                  value={customerName}
                  onChange={e => setCustomerName(e.target.value)}
                  required
                />
              </label>

              <label>
                Número da mesa *
                <input
                  type="text"
                  value={tableNumber}
                  onChange={e => setTableNumber(e.target.value)}
                  required
                />
              </label>
            </div>

            <label>
              Observação
              <textarea
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Ex.: Sem cebola, ponto da carne..."
              />
            </label>

            <div style={{ marginTop: 14 }}>
              <ScrollableStrip>
                <button
                  type="button"
                  className={selectedCat === 'todas' ? 'chosen' : ''}
                  onClick={() => setSelectedCat('todas')}
                >
                  Todas ({products.length})
                </button>
                {groupedProducts.map(cat => (
                  <button
                    type="button"
                    key={cat.id}
                    className={selectedCat === cat.id ? 'chosen' : ''}
                    onClick={() => setSelectedCat(cat.id)}
                  >
                    {cat.nome} ({cat.products.length})
                  </button>
                ))}
                {uncategorized.length > 0 && (
                  <button
                    type="button"
                    className={selectedCat === 'sem_categoria' ? 'chosen' : ''}
                    onClick={() => setSelectedCat('sem_categoria')}
                  >
                    Sem categoria ({uncategorized.length})
                  </button>
                )}
              </ScrollableStrip>
            </div>

            <div className="categories-menu" style={{ marginTop: 12 }}>
              {visibleGroups.map(cat => (
                <div className="category-section" key={cat.id}>
                  <div className="category-header">
                    <h3>{cat.nome}</h3>
                    <span>{cat.products.length} itens</span>
                  </div>
                  <div className="menu">
                    {cat.products.map(p => {
                      const qtd = cart[p.id] || 0;
                      const disabledAdd = !p.disponivel && qtd === 0;
                      return (
                        <div
                          className="menuitem"
                          key={p.id}
                          style={{ opacity: disabledAdd ? 0.45 : 1 }}
                        >
                          <div>
                            <b>{p.nome}</b>
                            <small>{brl(p.preco)}</small>
                          </div>

                          <div className="qty">
                            <button
                              type="button"
                              disabled={qtd === 0}
                              onClick={() =>
                                setCart({
                                  ...cart,
                                  [p.id]: Math.max(0, qtd - 1)
                                })
                              }
                            >
                              <Minus size={14} />
                            </button>

                            <b>{qtd}</b>

                            <button
                              type="button"
                              disabled={!p.disponivel}
                              onClick={() =>
                                setCart({
                                  ...cart,
                                  [p.id]: qtd + 1
                                })
                              }
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {showUncategorized && (
                <div className="category-section">
                  <div className="category-header">
                    <h3>Sem categoria</h3>
                    <span>{uncategorized.length} itens</span>
                  </div>
                  <div className="menu">
                    {uncategorized.map(p => {
                      const qtd = cart[p.id] || 0;
                      return (
                        <div className="menuitem" key={p.id}>
                          <div>
                            <b>{p.nome}</b>
                            <small>{brl(p.preco)}</small>
                          </div>

                          <div className="qty">
                            <button
                              type="button"
                              disabled={qtd === 0}
                              onClick={() =>
                                setCart({
                                  ...cart,
                                  [p.id]: Math.max(0, qtd - 1)
                                })
                              }
                            >
                              <Minus size={14} />
                            </button>

                            <b>{qtd}</b>

                            <button
                              type="button"
                              disabled={!p.disponivel}
                              onClick={() =>
                                setCart({
                                  ...cart,
                                  [p.id]: qtd + 1
                                })
                              }
                            >
                              <Plus size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="total">
              <span>Novo total</span>
              <b>{brl(total)}</b>
            </div>

            <div className="actions" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="secondary"
                onClick={onClose}
                disabled={saving}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="primary"
                disabled={saving || total <= 0}
              >
                {saving ? 'Salvando...' : 'Salvar alterações'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function Orders() {
  const [orders, S] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState('ativos');
  const [paymentFilter, setPaymentFilter] = useState('todos');
  const [dateScope, setDateScope] = useState<'dia' | 'todos'>('dia');
  const [selectedDate, setSelectedDate] = useState<string>(todayInputValue());
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);

  function statusPagamento(o: any) {
    const recebido = (o.pagamentos || [])
      .filter((p: any) => p.status === 'confirmado')
      .reduce((s: number, p: any) => s + Number(p.valor), 0);

    return recebido >= Number(o.total) ? 'Pago' : 'Pagamento pendente';
  }

  async function load() {
    let q = supabase
      .from('pedidos')
      .select('*, pagamentos(valor,status)')
      .order('criado_em', { ascending: false })
      .limit(100);

    if (dateScope === 'dia' && selectedDate) {
      const [y, m, d] = selectedDate.split('-').map(Number);
      const startOfDay = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
      const endOfDay = new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
      q = q.gte('criado_em', startOfDay).lte('criado_em', endOfDay);
    }

    if (orderFilter !== 'ativos' && orderFilter !== 'todos') {
      q = q.eq('status', orderFilter);
    }

    const { data, error } = await q;

    if (error) {
      alert('Erro ao carregar pedidos: ' + error.message);
      return;
    }

    let resultado = data || [];

    const valorRecebido = (o: any) =>
      (o.pagamentos || [])
        .filter((p: any) => p.status === 'confirmado')
        .reduce((s: number, p: any) => s + Number(p.valor), 0);

    if (orderFilter === 'ativos') {
      resultado = resultado.filter(
        o =>
          o.status !== 'cancelado' &&
          (o.status !== 'entregue' || valorRecebido(o) < Number(o.total))
      );
    }

    if (paymentFilter === 'pagos') {
      resultado = resultado.filter(o => valorRecebido(o) >= Number(o.total));
    }

    if (paymentFilter === 'pendentes') {
      resultado = resultado.filter(
        o => o.status !== 'cancelado' && valorRecebido(o) < Number(o.total)
      );
    }

    S(resultado as Order[]);
  }

  useEffect(() => {
    load();
  }, [orderFilter, paymentFilter, dateScope, selectedDate]);

  useEffect(() => {
    const ch = supabase
      .channel('orders')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pedidos' },
        load
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ch);
    };
  }, [orderFilter, paymentFilter, dateScope, selectedDate]);

  async function advance(o: Order) {
    const next: any = {
      recebido: 'em_preparo',
      em_preparo: 'pronto',
      pronto: 'entregue'
    };

    if (!next[o.status]) return;

    const { error } = await supabase.rpc('atualizar_status_pedido', {
      p_pedido_id: o.id,
      p_novo_status: next[o.status],
      p_motivo: null
    });

    if (error) alert(error.message);
    load();
  }

  async function cancel(o: Order) {
    const reason = prompt('Motivo do cancelamento:');
    if (!reason) return;

    const { error } = await supabase.rpc('atualizar_status_pedido', {
      p_pedido_id: o.id,
      p_novo_status: 'cancelado',
      p_motivo: reason
    });

    if (error) alert(error.message);
    load();
  }

  const isToday = dateScope === 'dia' && selectedDate === todayInputValue();

  return (
    <div className="page">
      <div className="heading">
        <div>
          <small>ATENDIMENTO</small>
          <h1>Pedidos</h1>
        </div>

        <Link className="primary" to="/novo">
          + Novo
        </Link>
      </div>

      <div className="filters-toolbar">
        <ScrollableStrip>
          {[
            ['todos', 'Todos'],
            ['ativos', 'Em andamento'],
            ['recebido', 'Recebidos'],
            ['em_preparo', 'Em preparo'],
            ['pronto', 'Prontos'],
            ['entregue', 'Entregues'],
            ['cancelado', 'Cancelados']
          ].map(([v, l]) => (
            <button
              className={orderFilter === v ? 'chosen' : ''}
              onClick={() => setOrderFilter(v)}
              key={v}
            >
              {l}
            </button>
          ))}
        </ScrollableStrip>

        <div className="filters-controls">
          <input
            type="date"
            className="payment-select"
            value={dateScope === 'dia' ? selectedDate : ''}
            onChange={e => {
              if (e.target.value) {
                setSelectedDate(e.target.value);
                setDateScope('dia');
              } else {
                setDateScope('todos');
              }
            }}
            aria-label="Filtrar por data"
          />

          <button
            type="button"
            className={dateScope === 'todos' ? 'chosen pill-btn' : 'secondary pill-btn'}
            onClick={() =>
              setDateScope(prev => {
                if (prev === 'todos') {
                  setSelectedDate(todayInputValue());
                  return 'dia';
                }
                return 'todos';
              })
            }
          >
            {dateScope === 'todos' ? 'Todos os dias' : 'Ver todos'}
          </button>

          {!isToday && dateScope === 'dia' && (
            <button
              type="button"
              className="secondary pill-btn"
              onClick={() => {
                setSelectedDate(todayInputValue());
                setDateScope('dia');
              }}
            >
              Hoje
            </button>
          )}

          <select
            className="payment-select"
            value={paymentFilter}
            onChange={e => setPaymentFilter(e.target.value)}
            aria-label="Filtrar por pagamento"
          >
            <option value="todos">Pagamento: Todos</option>
            <option value="pagos">Pagamento: Pagos</option>
            <option value="pendentes">Pagamento: Pendentes</option>
          </select>
        </div>
      </div>

      <section className="panel">
        <h2>
          {dateScope === 'todos'
            ? `Todos os pedidos (${orders.length})`
            : isToday
            ? `Pedidos de hoje (${orders.length})`
            : `Pedidos de ${selectedDate.split('-').reverse().join('/')} (${orders.length})`}
        </h2>

        {orders.length ? (
          orders.map(o => (
            <div className="order" key={o.id}>
              <div className="row">
                <b>Pedido #{o.numero}</b>

                <div className="order-statuses">
                  <span className={'pill ' + o.status}>
                    {labelStatus(o.status)}
                  </span>

                  <span
                    className={
                      'payment-status ' +
                      (statusPagamento(o) === 'Pago'
                        ? 'payment-paid'
                        : 'payment-pending')
                    }
                  >
                    {statusPagamento(o)}
                  </span>
                </div>
              </div>

              <div className="order-customer">
                {o.nome_cliente && (
                  <span>
                    <b>Cliente:</b> {o.nome_cliente}
                  </span>
                )}

                {o.numero_mesa && (
                  <span>
                    <b>Mesa:</b> {o.numero_mesa}
                  </span>
                )}

                {!o.nome_cliente && !o.numero_mesa && (
                  <span>Cliente não identificado</span>
                )}
              </div>

              <small>{date(o.criado_em)}</small>

              <div className="row">
                <b>{brl(o.total)}</b>

                <div className="actions">
                  {o.status !== 'cancelado' && (
                    <button
                      className="secondary"
                      onClick={() => setEditingOrderId(o.id)}
                    >
                      <Pencil size={13} /> Editar
                    </button>
                  )}

                  {o.status !== 'entregue' && o.status !== 'cancelado' && (
                    <>
                      <button
                        className="secondary"
                        onClick={() => advance(o)}
                      >
                        {o.status === 'recebido'
                          ? 'Preparar'
                          : o.status === 'em_preparo'
                          ? 'Pronto'
                          : 'Entregar'}
                      </button>

                      <button
                        className="danger"
                        onClick={() => cancel(o)}
                      >
                        Cancelar
                      </button>
                    </>
                  )}
                </div>
              </div>

              <Link to={'/pedido/' + o.id}>Detalhes e pagamento →</Link>
            </div>
          ))
        ) : (
          <p className="empty">Nenhum pedido neste filtro.</p>
        )}
      </section>

      {editingOrderId && (
        <EditOrderModal
          orderId={editingOrderId}
          onClose={() => setEditingOrderId(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}

function Products() {
  const [items, S] = useState<Product[]>([]);
  const [cats, C] = useState<Category[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('todas');
  const [name, N] = useState('');
  const [price, P] = useState('');
  const [cat, Cat] = useState('');
  const [edit, Edit] = useState<string | null>(null);
  const [available, A] = useState(true);

  async function load() {
    const [{ data: p }, { data: c }] = await Promise.all([
      supabase.from('produtos').select('*').order('nome'),
      supabase.from('categorias').select('*').eq('ativo', true).order('nome')
    ]);

    S((p || []) as Product[]);
    C((c || []) as Category[]);
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();

    const payload = {
      nome: name,
      preco: Number(price),
      categoria_id: cat || null,
      disponivel: available,
      ativo: true
    };

    const r = edit
      ? await supabase.from('produtos').update(payload).eq('id', edit)
      : await supabase.from('produtos').insert(payload);

    if (r.error) {
      alert(r.error.message);
      return;
    }

    N('');
    P('');
    Cat('');
    Edit(null);
    A(true);
    load();
  }

  function start(p?: Product) {
    Edit(p?.id || null);
    N(p?.nome || '');
    P(p ? String(p.preco) : '');
    Cat(p?.categoria_id || '');
    A(p?.disponivel ?? true);
  }

  const grouped = cats
    .map(c => ({
      category: c,
      products: items.filter(p => p.categoria_id === c.id)
    }))
    .filter(g => g.products.length > 0);

  const uncategorized = items.filter(
    p => !cats.some(c => c.id === p.categoria_id)
  );

  const visibleGroups =
    selectedCat === 'todas'
      ? grouped
      : grouped.filter(g => g.category.id === selectedCat);

  const showUncategorized =
    (selectedCat === 'todas' || selectedCat === 'sem_categoria') &&
    uncategorized.length > 0;

  function renderProduct(p: Product) {
    return (
      <div className="row" key={p.id}>
        <div>
          <b>{p.nome}</b>
          <small>
            {brl(p.preco)} · {p.disponivel ? 'Disponível' : 'Indisponível'}
          </small>
        </div>

        <div className="actions">
          <button className="secondary" onClick={() => start(p)}>
            Editar
          </button>

          <button
            className={p.disponivel ? 'secondary' : 'danger'}
            onClick={async () => {
              const { error } = await supabase
                .from('produtos')
                .update({ disponivel: !p.disponivel })
                .eq('id', p.id);

              if (error) {
                alert(error.message);
                return;
              }

              load();
            }}
          >
            {p.disponivel ? 'indisponibilizar' : 'disponibilizar'}
          </button>

          <button
            className="danger"
            onClick={async () => {
              const confirmed = window.confirm(
                `Deseja realmente excluir o produto "${p.nome}"?`
              );

              if (!confirmed) return;

              const { error } = await supabase
                .from('produtos')
                .delete()
                .eq('id', p.id);

              if (error) {
                alert('Não foi possível excluir o produto: ' + error.message);
                return;
              }

              if (edit === p.id) {
                start();
              }

              load();
            }}
          >
            Excluir
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="heading">
        <div>
          <small>CARDÁPIO</small>
          <h1>Produtos</h1>
        </div>
      </div>

      <section className="panel">
        <h2>{edit ? 'Editar produto' : 'Cadastrar produto'}</h2>

        <form className="formgrid" onSubmit={save}>
          <label>
            Nome
            <input value={name} onChange={e => N(e.target.value)} required />
          </label>

          <label>
            Preço
            <input
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={e => P(e.target.value)}
              required
            />
          </label>

          <label>
            Categoria
            <select value={cat} onChange={e => Cat(e.target.value)}>
              <option value="">Sem categoria</option>
              {cats.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={available}
              onChange={e => A(e.target.checked)}
            />
            Disponível
          </label>

          <button className="primary">Salvar</button>

          {edit && (
            <button
              type="button"
              className="secondary"
              onClick={() => start()}
            >
              Cancelar edição
            </button>
          )}
        </form>
      </section>

      <section className="panel">
        <h2>Produtos cadastrados</h2>

        {items.length ? (
          <>
            <div style={{ marginBottom: 14 }}>
              <ScrollableStrip>
                <button
                  type="button"
                  className={selectedCat === 'todas' ? 'chosen' : ''}
                  onClick={() => setSelectedCat('todas')}
                >
                  Todas ({items.length})
                </button>
                {grouped.map(g => (
                  <button
                    type="button"
                    key={g.category.id}
                    className={selectedCat === g.category.id ? 'chosen' : ''}
                    onClick={() => setSelectedCat(g.category.id)}
                  >
                    {g.category.nome} ({g.products.length})
                  </button>
                ))}
                {uncategorized.length > 0 && (
                  <button
                    type="button"
                    className={selectedCat === 'sem_categoria' ? 'chosen' : ''}
                    onClick={() => setSelectedCat('sem_categoria')}
                  >
                    Sem categoria ({uncategorized.length})
                  </button>
                )}
              </ScrollableStrip>
            </div>

            {visibleGroups.map(g => (
              <div className="category-section" key={g.category.id}>
                <div className="category-header">
                  <h3>{g.category.nome}</h3>
                  <span>{g.products.length} itens</span>
                </div>
                {g.products.map(renderProduct)}
              </div>
            ))}

            {showUncategorized && (
              <div className="category-section">
                <div className="category-header">
                  <h3>Sem categoria</h3>
                  <span>{uncategorized.length} itens</span>
                </div>
                {uncategorized.map(renderProduct)}
              </div>
            )}
          </>
        ) : (
          <p className="empty">Nenhum produto cadastrado.</p>
        )}
      </section>

      <section className="panel">
        <h2>Cadastrar categoria</h2>
        <CategoryManager categories={cats} onChange={load} />
      </section>
    </div>
  );
}

function CategoryManager({
  categories,
  onChange
}: {
  categories: Category[];
  onChange: () => void;
}) {
  const [name, N] = useState('');
  const [edit, Edit] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();

    const nome = name.trim();
    if (!nome) return;

    const { error } = edit
      ? await supabase.from('categorias').update({ nome }).eq('id', edit)
      : await supabase.from('categorias').insert({ nome });

    if (error) {
      alert(error.message);
      return;
    }

    N('');
    Edit(null);
    onChange();
  }

  function startEdit(c: Category) {
    Edit(c.id);
    N(c.nome);
  }

  async function remove(c: Category) {
    const confirmed = window.confirm(
      `Deseja realmente excluir a categoria "${c.nome}"? Os produtos vinculados passarão para Sem categoria.`
    );

    if (!confirmed) return;

    const { error: productError } = await supabase
      .from('produtos')
      .update({ categoria_id: null })
      .eq('categoria_id', c.id);

    if (productError) {
      alert('Erro ao atualizar os produtos: ' + productError.message);
      return;
    }

    const { error } = await supabase
      .from('categorias')
      .update({ ativo: false })
      .eq('id', c.id);

    if (error) {
      alert('Erro ao excluir categoria: ' + error.message);
      onChange();
      return;
    }

    if (edit === c.id) {
      Edit(null);
      N('');
    }

    onChange();
  }

  return (
    <div>
      <form className="inline" onSubmit={save}>
        <input
          placeholder="Nome da categoria"
          value={name}
          onChange={e => N(e.target.value)}
          required
        />

        <button className="primary">
          {edit ? 'Salvar alteração' : 'Adicionar categoria'}
        </button>

        {edit && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              Edit(null);
              N('');
            }}
          >
            Cancelar
          </button>
        )}
      </form>

      <div style={{ marginTop: '16px' }}>
        <h3>Categorias cadastradas</h3>

        {categories.length ? (
          categories.map(c => (
            <div className="row" key={c.id}>
              <b>{c.nome}</b>

              <div className="actions">
                <button className="secondary" onClick={() => startEdit(c)}>
                  Editar
                </button>

                <button className="danger" onClick={() => remove(c)}>
                  Excluir
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="empty">Nenhuma categoria cadastrada.</p>
        )}
      </div>
    </div>
  );
}

function NewOrder() {
  const [products, P] = useState<Product[]>([]);
  const [categories, Cat] = useState<{ id: string; nome: string }[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('todas');
  const [cart, C] = useState<Record<string, number>>({});
  const [note, N] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [busy, B] = useState(false);

  const nav = useNavigate();

  useEffect(() => {
    async function loadData() {
      const { data: productsData, error: productsError } = await supabase
        .from('produtos')
        .select('*')
        .eq('ativo', true)
        .order('nome');

      const { data: categoriesData, error: categoriesError } = await supabase
        .from('categorias')
        .select('id, nome')
        .order('nome');

      if (productsError) {
        alert(productsError.message);
        return;
      }

      if (categoriesError) {
        alert(categoriesError.message);
        return;
      }

      P((productsData || []) as Product[]);
      Cat(categoriesData || []);
    }

    loadData();
  }, []);

  const total = products.reduce(
    (s, p) => s + (cart[p.id] || 0) * Number(p.preco),
    0
  );
  const cartProducts = products.filter(p => (cart[p.id] || 0) > 0);

  const groupedProducts = categories
    .map(category => ({
      ...category,
      products: products.filter(p => p.categoria_id === category.id)
    }))
    .filter(category => category.products.length > 0);

  const uncategorized = products.filter(
    p => !p.categoria_id || !categories.some(c => c.id === p.categoria_id)
  );

  const visibleGroups =
    selectedCat === 'todas'
      ? groupedProducts
      : groupedProducts.filter(g => g.id === selectedCat);

  const showUncategorized =
    (selectedCat === 'todas' || selectedCat === 'sem_categoria') &&
    uncategorized.length > 0;

  async function submit() {
    if (!customerName.trim()) {
      alert('Informe o nome do cliente.');
      return;
    }

    if (!tableNumber.trim()) {
      alert('Informe o número da mesa.');
      return;
    }

    const itens = products
      .filter(p => cart[p.id] > 0)
      .map(p => ({
        produto_id: p.id,
        quantidade: cart[p.id]
      }));

    if (!itens.length) return;

    B(true);

    const { data, error } = await supabase.rpc('criar_pedido', {
      p_nome_cliente: customerName || null,
      p_numero_mesa: tableNumber || null,
      p_observacao: note || null,
      p_itens: itens
    });

    B(false);

    if (error) {
      alert(error.message);
    } else {
      nav('/pedido/' + data);
    }
  }

  function ProductItem({ p }: { p: Product }) {
    return (
      <div
        className="menuitem"
        key={p.id}
        style={{
          opacity: p.disponivel ? 1 : 0.4
        }}
      >
        <div>
          <b>{p.nome}</b>
          <small>
            {brl(p.preco)}
            {!p.disponivel && ' · Indisponível'}
          </small>
        </div>

        <div className="qty">
          <button
            disabled={!p.disponivel}
            onClick={() =>
              C({
                ...cart,
                [p.id]: Math.max(0, (cart[p.id] || 0) - 1)
              })
            }
          >
            <Minus size={15} />
          </button>

          <b>{cart[p.id] || 0}</b>

          <button
            disabled={!p.disponivel}
            onClick={() =>
              C({
                ...cart,
                [p.id]: (cart[p.id] || 0) + 1
              })
            }
          >
            <Plus size={15} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="heading">
        <div>
          <small>ATENDIMENTO</small>
          <h1>Novo pedido</h1>
        </div>
      </div>

      <section className="panel">
        <h2>Cardápio</h2>

        <div style={{ marginBottom: 14 }}>
          <ScrollableStrip>
            <button
              type="button"
              className={selectedCat === 'todas' ? 'chosen' : ''}
              onClick={() => setSelectedCat('todas')}
            >
              Todas ({products.length})
            </button>
            {groupedProducts.map(category => (
              <button
                type="button"
                key={category.id}
                className={selectedCat === category.id ? 'chosen' : ''}
                onClick={() => setSelectedCat(category.id)}
              >
                {category.nome} ({category.products.length})
              </button>
            ))}
            {uncategorized.length > 0 && (
              <button
                type="button"
                className={selectedCat === 'sem_categoria' ? 'chosen' : ''}
                onClick={() => setSelectedCat('sem_categoria')}
              >
                Sem categoria ({uncategorized.length})
              </button>
            )}
          </ScrollableStrip>
        </div>

        <div className="categories-menu">
          {visibleGroups.map(category => (
            <div className="category-section" key={category.id}>
              <div className="category-header">
                <h3>{category.nome}</h3>
                <span>{category.products.length} itens</span>
              </div>

              <div className="menu">
                {category.products.map(p => (
                  <ProductItem key={p.id} p={p} />
                ))}
              </div>
            </div>
          ))}

          {showUncategorized && (
            <div className="category-section">
              <div className="category-header">
                <h3>Sem categoria</h3>
                <span>{uncategorized.length} itens</span>
              </div>

              <div className="menu">
                {uncategorized.map(p => (
                  <ProductItem key={p.id} p={p} />
                ))}
              </div>
            </div>
          )}
        </div>

        {cartProducts.length > 0 && (
          <div className="cart-summary">
            <div className="cart-summary-header">
              <h2>Resumo do pedido</h2>

              <button
                type="button"
                className="secondary cart-clear-button"
                onClick={() => C({})}
              >
                Esvaziar carrinho
              </button>
            </div>

            {cartProducts.map(p => (
              <div className="cart-item" key={p.id}>
                <div className="cart-item-info">
                  <b>{p.nome}</b>
                  <small>{brl(p.preco)} cada</small>
                </div>

                <div className="cart-item-controls">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      C({
                        ...cart,
                        [p.id]: Math.max(0, cart[p.id] - 1)
                      })
                    }
                  >
                    <Minus size={14} />
                  </button>

                  <b>{cart[p.id]}x</b>

                  <button
                    type="button"
                    className="secondary"
                    onClick={() =>
                      C({
                        ...cart,
                        [p.id]: cart[p.id] + 1
                      })
                    }
                  >
                    <Plus size={14} />
                  </button>

                  <b className="cart-subtotal">
                    {brl(Number(p.preco) * cart[p.id])}
                  </b>
                </div>
              </div>
            ))}

            <div className="cart-total">
              <span>Total do pedido</span>
              <b>{brl(total)}</b>
            </div>
          </div>
        )}

        <div className="formgrid">
          <label>
            Nome do cliente *
            <input
              type="text"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
              placeholder="Ex.: João da Silva"
              required
            />
          </label>

          <label>
            Número da mesa *
            <input
              type="text"
              value={tableNumber}
              onChange={e => setTableNumber(e.target.value)}
              placeholder="Ex.: 02"
              required
            />
          </label>
        </div>

        <label>
          Observação
          <textarea
            value={note}
            onChange={e => N(e.target.value)}
            placeholder="Ex.: Sem cebola, ponto da carne..."
          />
        </label>

        <div className="total">
          <span>Total</span>
          <b>{brl(total)}</b>
        </div>

        <button
          className="primary wide"
          disabled={busy || total <= 0}
          onClick={submit}
        >
          {busy ? 'Salvando...' : 'Confirmar pedido'}
        </button>
      </section>
    </div>
  );
}

function OrderDetail() {
  const id = location.pathname.split('/').pop()!;

  const [order, O] = useState<any>(null);
  const [methods, M] = useState<any[]>([]);
  const [method, Me] = useState('');
  const [amount, A] = useState('');
  const [editing, setEditing] = useState(false);

  async function load() {
    const [{ data: o }, { data: m }] = await Promise.all([
      supabase
        .from('pedidos')
        .select(
          '*,itens_pedido(*,produtos(categoria_id,categorias(nome))),pagamentos(*,formas_pagamento(nome))'
        )
        .eq('id', id)
        .single(),

      supabase.from('formas_pagamento').select('*').eq('ativo', true)
    ]);

    O(o);
    M(m || []);

    if (m?.length && !method) Me(m[0].id);
  }

  useEffect(() => {
    load();
  }, [id]);

  const paid =
    order?.pagamentos
      ?.filter((p: any) => p.status === 'confirmado')
      .reduce((s: number, p: any) => s + Number(p.valor), 0) || 0;

  const groupedItems: Record<string, any[]> = (order?.itens_pedido || []).reduce(
    (grupos: Record<string, any[]>, item: any) => {
      const categoria = item.produtos?.categorias?.nome || 'Sem categoria';

      if (!grupos[categoria]) {
        grupos[categoria] = [];
      }

      grupos[categoria].push(item);

      return grupos;
    },
    {} as Record<string, any[]>
  );

  async function pay(e: React.FormEvent) {
    e.preventDefault();

    const { error } = await supabase.rpc('registrar_pagamento', {
      p_pedido_id: id,
      p_forma_pagamento_id: method,
      p_valor: Number(amount)
    });

    if (error) {
      alert(error.message);
    } else {
      A('');
      load();
    }
  }

  if (!order) return <p>Carregando pedido...</p>;

  return (
    <div className="page">
      <div className="heading">
        <div>
          <small>DETALHES</small>
          <h1>Pedido #{order.numero}</h1>
          <p>{date(order.criado_em)}</p>
        </div>

        <div className="order-detail-actions">
          <span className={'pill ' + order.status}>
            {labelStatus(order.status)}
          </span>

          <div className="actions">
            {order.status !== 'cancelado' && (
              <button
                type="button"
                className="secondary"
                onClick={() => setEditing(true)}
              >
                <Pencil size={14} /> Editar pedido
              </button>
            )}

            <Link to="/pedidos" className="secondary">
              ← Voltar
            </Link>
          </div>
        </div>
      </div>

      <section className="panel">
        <h2>Identificação do cliente</h2>

        <div className="order-customer">
          <span>
            <b>Cliente:</b> {order.nome_cliente || 'Não informado'}
          </span>

          <span>
            <b>Mesa:</b> {order.numero_mesa || 'Não informada'}
          </span>
        </div>

        {order.observacao && (
          <p style={{ fontSize: 12, color: '#57534e', margin: '8px 0 0' }}>
            <b>Observação:</b> {order.observacao}
          </p>
        )}
      </section>

      <section className="panel">
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Itens</h2>

        {Object.entries(groupedItems).map(([categoria, itens]) => (
          <div key={categoria} style={{ marginBottom: 16 }}>
            <h3 style={{ fontSize: 14, marginBottom: 10, fontWeight: 600 }}>
              {categoria}
            </h3>

            {itens.map((i: any) => (
              <div className="row" key={i.id}>
                <span>
                  {i.quantidade}× {i.nome_produto}
                </span>
                <b>{brl(i.subtotal)}</b>
              </div>
            ))}
          </div>
        ))}

        <div className="total">
          <span style={{ fontSize: 16, fontWeight: 700 }}>Total</span>
          <b style={{ fontSize: 20 }}>{brl(order.total)}</b>
        </div>
      </section>

      <section className="panel">
        <h2>Pagamentos</h2>

        <div className="row">
          <span>Recebido</span>
          <b>{brl(paid)}</b>
        </div>

        <div className="row">
          <span>Saldo</span>
          <b>{brl(Math.max(0, Number(order.total) - paid))}</b>
        </div>

        {order.pagamentos.map((p: any) => (
          <div className="row" key={p.id}>
            <span>{p.formas_pagamento?.nome}</span>
            <b>{brl(p.valor)}</b>
          </div>
        ))}

        {Number(order.total) > paid && order.status !== 'cancelado' && (
          <form onSubmit={pay}>
            <label>
              Forma
              <select value={method} onChange={e => Me(e.target.value)}>
                {methods.map(m => (
                  <option value={m.id} key={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Valor
              <input
                type="number"
                min="0.01"
                step="0.01"
                max={Number(order.total) - paid}
                value={amount}
                onChange={e => A(e.target.value)}
                required
              />
            </label>

            <button className="primary wide">Registrar pagamento</button>
          </form>
        )}
      </section>

      {editing && (
        <EditOrderModal
          orderId={id}
          onClose={() => setEditing(false)}
          onSaved={load}
        />
      )}
    </div>
  );
}

function Reports() {
  const [start, S] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .slice(0, 10)
  );

  const [end, E] = useState(new Date().toISOString().slice(0, 10));

  const [sum, Su] = useState(0);
  const [received, R] = useState(0);
  const [pending, P] = useState(0);
  const [count, C] = useState(0);
  const [cancelled, Ca] = useState(0);
  const [average, A] = useState(0);
  const [busy, B] = useState(false);
  const [topProducts, TP] = useState<
    { nome: string; quantidade: number; faturamento: number }[]
  >([]);
  const [dailySales, DS] = useState<{ data: string; total: number }[]>([]);

  async function load() {
    if (!start || !end || start > end) {
      alert('Informe um período válido.');
      return;
    }

    B(true);

    const from = new Date(start + 'T00:00:00-03:00').toISOString();
    const to = new Date(end + 'T23:59:59-03:00').toISOString();

    const { data, error } = await supabase
      .from('pedidos')
      .select(
        'id, criado_em, total, status, itens_pedido(quantidade, produto_id, nome_produto, subtotal), pagamentos(valor, status)'
      )
      .gte('criado_em', from)
      .lte('criado_em', to);

    B(false);

    if (error) {
      alert('Erro ao carregar relatório: ' + error.message);
      return;
    }

    const orders = data || [];

    const validOrders = orders.filter(p => p.status !== 'cancelado');
    const cancelledOrders = orders.filter(p => p.status === 'cancelado');

    const daily: Record<string, number> = {};

    validOrders.forEach(pedido => {
      const dia = pedido.criado_em.slice(0, 10);
      daily[dia] = (daily[dia] || 0) + Number(pedido.total || 0);
    });

    DS(
      Object.entries(daily)
        .map(([data, total]) => ({ data, total }))
        .sort((a, b) => a.data.localeCompare(b.data))
    );

    const ranking: Record<
      string,
      {
        nome: string;
        quantidade: number;
        faturamento: number;
      }
    > = {};

    validOrders.forEach(pedido => {
      (pedido.itens_pedido || []).forEach(item => {
        const id = item.produto_id || `antigo-${item.nome_produto}`;
        const nome = item.nome_produto || 'Produto';

        if (!ranking[id]) {
          ranking[id] = {
            nome,
            quantidade: 0,
            faturamento: 0
          };
        }

        ranking[id].nome = nome;
        ranking[id].quantidade += Number(item.quantidade || 0);
        ranking[id].faturamento += Number(item.subtotal || 0);
      });
    });

    TP(
      Object.values(ranking)
        .sort(
          (a, b) =>
            b.quantidade - a.quantidade || b.faturamento - a.faturamento
        )
        .slice(0, 10)
    );

    const totalSold = validOrders.reduce(
      (s, p) => s + Number(p.total || 0),
      0
    );

    const totalReceived = validOrders.reduce(
      (s, p) =>
        s +
        (p.pagamentos || [])
          .filter(pg => pg.status === 'confirmado')
          .reduce((v, pg) => v + Number(pg.valor || 0), 0),
      0
    );

    const totalPending = Math.max(0, totalSold - totalReceived);

    Su(totalSold);
    R(totalReceived);
    P(totalPending);
    C(validOrders.length);
    Ca(cancelledOrders.length);

    A(validOrders.length > 0 ? totalSold / validOrders.length : 0);
  }

  useEffect(() => {
    load();
  }, []);

  const chartSales = (() => {
    if (dailySales.length <= 31) {
      return dailySales.map(item => ({
        data: item.data,
        label: item.data.split('-').reverse().join('/'),
        total: item.total
      }));
    }

    if (dailySales.length <= 90) {
      const grupos: Record<string, number> = {};

      dailySales.forEach(item => {
        const data = new Date(`${item.data}T12:00:00`);
        data.setDate(data.getDate() - data.getDay());

        const chave = `${data.getFullYear()}-${String(
          data.getMonth() + 1
        ).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;

        grupos[chave] = (grupos[chave] || 0) + item.total;
      });

      return Object.entries(grupos)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([data, total]) => ({
          data,
          label: `Semana ${data.slice(8, 10)}/${data.slice(5, 7)}`,
          total
        }));
    }

    const grupos: Record<string, number> = {};

    dailySales.forEach(item => {
      const chave = item.data.slice(0, 7);
      grupos[chave] = (grupos[chave] || 0) + item.total;
    });

    return Object.entries(grupos)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([data, total]) => {
        const [ano, mes] = data.split('-');

        return {
          data,
          label: new Date(Number(ano), Number(mes) - 1, 1).toLocaleDateString(
            'pt-BR',
            {
              month: 'short',
              year: 'numeric'
            }
          ),
          total
        };
      });
  })();

  const maxDailySales = Math.max(1, ...chartSales.map(item => item.total));

  return (
    <div className="page">
      <div className="heading">
        <div>
          <small>ADMINISTRAÇÃO</small>
          <h1>Relatórios</h1>
          <p>Acompanhe o desempenho do restaurante.</p>
        </div>
      </div>

      <section className="panel">
        <h2>Período do relatório</h2>

        <div className="formgrid">
          <label>
            De
            <input type="date" value={start} onChange={e => S(e.target.value)} />
          </label>

          <label>
            Até
            <input type="date" value={end} onChange={e => E(e.target.value)} />
          </label>

          <button className="primary" onClick={load} disabled={busy}>
            {busy ? 'Carregando...' : 'Filtrar'}
          </button>
        </div>
      </section>

      <div className="stats">
        <Stat label="Total vendido" value={brl(sum)} />
        <Stat label="Total recebido" value={brl(received)} />
        <Stat label="Pagamento pendente" value={brl(pending)} />
        <Stat label="Pedidos realizados" value={String(count)} />
        <Stat label="Ticket médio" value={brl(average)} />
        <Stat label="Pedidos cancelados" value={String(cancelled)} />
      </div>

      <section className="panel">
        <h2>Vendas por dia</h2>

        {dailySales.length === 0 ? (
          <div className="empty">Nenhuma venda neste período.</div>
        ) : (
          chartSales.map(item => (
            <div key={item.data} style={{ marginBottom: 16 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: 6
                }}
              >
                <b>{item.label}</b>
                <b>{brl(item.total)}</b>
              </div>

              <div
                style={{
                  width: '100%',
                  height: 12,
                  background: '#e5e7eb',
                  borderRadius: 10,
                  overflow: 'hidden'
                }}
              >
                <div
                  title={brl(item.total)}
                  style={{
                    width: `${Math.max((item.total / maxDailySales) * 100, 1)}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #4ade80, #16a34a)',
                    borderRadius: 10,
                    transition: 'width 0.35s ease'
                  }}
                />
              </div>
            </div>
          ))
        )}
      </section>

      <section className="panel">
        <h2>Produtos mais vendidos</h2>

        {topProducts.length === 0 ? (
          <div className="empty">
            Nenhuma venda de produtos neste período.
          </div>
        ) : (
          topProducts.map((p, index) => (
            <div className="row" key={p.nome}>
              <div>
                <b>
                  {index + 1}º - {p.nome}
                </b>
                <small>{p.quantidade} unidades vendidas</small>
              </div>

              <b>{brl(p.faturamento)}</b>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'administrador' | 'funcionario'>(
    'funcionario'
  );
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  async function loadUsers() {
    setLoadingUsers(true);

    const { data, error } = await supabase.functions.invoke(
      'gerenciar-usuarios',
      { body: { acao: 'listar' } }
    );

    setLoadingUsers(false);

    if (error) {
      let detalhes = error.message;

      try {
        const resposta = await error.context.json();
        detalhes =
          resposta.error || resposta.message || JSON.stringify(resposta);
      } catch {
        // Mantém a mensagem original caso não consiga ler a resposta.
      }

      alert('Erro ao carregar usuários: ' + detalhes);
      return;
    }

    if (data?.error) {
      alert(data.error);
      return;
    }

    setUsers(data?.usuarios || []);
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);

    const { data, error } = await supabase.functions.invoke(
      'gerenciar-usuarios',
      {
        body: {
          acao: 'criar',
          nome: name,
          email,
          senha: password,
          papel: role
        }
      }
    );

    if (error) {
      setBusy(false);

      const response = error.context;

      if (response instanceof Response) {
        const texto = await response.clone().text();
        alert(texto);
      } else {
        alert(error.message);
      }

      return;
    }

    setBusy(false);

    if (data?.error) {
      alert(data.error);
      return;
    }

    alert(data?.mensagem || 'Usuário criado com sucesso!');

    setName('');
    setEmail('');
    setPassword('');
    setRole('funcionario');

    loadUsers();
  }

  async function changeStatus(user: any) {
    const newStatus = !user.ativo;

    const confirmed = window.confirm(
      `Deseja ${newStatus ? 'ativar' : 'desativar'} o usuário ${user.nome}?`
    );

    if (!confirmed) return;

    const { data, error } = await supabase.functions.invoke(
      'gerenciar-usuarios',
      {
        body: {
          acao: 'alterar_status',
          id: user.id,
          ativo: newStatus
        }
      }
    );

    if (error) {
      alert('Erro ao alterar usuário: ' + error.message);
      return;
    }

    if (data?.error) {
      alert(data.error);
      return;
    }

    alert(data?.mensagem || 'Status atualizado!');
    loadUsers();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedUser) return;

    if (newPassword.length < 8) {
      alert('A senha deve ter pelo menos 8 caracteres.');
      return;
    }

    const confirmed = window.confirm(
      `Deseja realmente alterar a senha de ${selectedUser.nome}?`
    );

    if (!confirmed) return;

    setChangingPassword(true);

    const { data, error } = await supabase.functions.invoke(
      'gerenciar-usuarios',
      {
        body: {
          acao: 'alterar_senha',
          id: selectedUser.id,
          senha: newPassword
        }
      }
    );

    setChangingPassword(false);

    if (error) {
      alert('Erro ao alterar senha: ' + error.message);
      return;
    }

    if (data?.error) {
      alert(data.error);
      return;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const currentUserId = sessionData.session?.user.id;

    if (selectedUser.id === currentUserId) {
      alert('Sua senha foi alterada! Faça login novamente com a nova senha.');

      await supabase.auth.signOut();

      window.location.href = '/login';
      return;
    }

    alert(data?.mensagem || 'Senha alterada com sucesso!');

    setSelectedUser(null);
    setNewPassword('');
  }

  return (
    <div className="page">
      <div className="heading">
        <div>
          <small>ADMINISTRAÇÃO</small>
          <h1>Usuários</h1>
          <p>Gerencie os acessos ao sistema.</p>
        </div>

        <button className="secondary" onClick={loadUsers}>
          <RefreshCw size={16} /> Atualizar
        </button>
      </div>

      <section className="panel">
        <h2>Cadastrar usuário</h2>

        <form className="formgrid" onSubmit={createUser}>
          <label>
            Nome completo
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Nome do funcionário"
              required
            />
          </label>

          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="usuario@email.com"
              required
            />
          </label>

          <label>
            Senha inicial
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Digite a senha inicial"
              minLength={8}
              required
            />
          </label>

          <label>
            Tipo de usuário
            <select
              value={role}
              onChange={e =>
                setRole(e.target.value as 'administrador' | 'funcionario')
              }
            >
              <option value="funcionario">Funcionário</option>
              <option value="administrador">Administrador</option>
            </select>
          </label>

          <button className="primary" disabled={busy}>
            {busy ? 'Criando usuário...' : 'Criar usuário'}
          </button>
        </form>

        <p className="empty">
          O usuário será criado imediatamente e poderá acessar o sistema usando
          o e-mail e a senha inicial definidos acima.
        </p>
      </section>

      <section className="panel">
        <h2>Usuários cadastrados</h2>

        {loadingUsers ? (
          <p className="empty">Carregando usuários...</p>
        ) : users.length === 0 ? (
          <p className="empty">Nenhum usuário encontrado.</p>
        ) : (
          users.map(user => (
            <div className="row" key={user.id}>
              <div>
                <b>{user.nome}</b>
                <small>{user.email}</small>
                <small>
                  {user.papel === 'administrador'
                    ? 'Administrador'
                    : 'Funcionário'}
                  {' · '}
                  {user.ativo ? 'Ativo' : 'Inativo'}
                </small>
              </div>

              <div className="actions">
                <button
                  className="secondary"
                  onClick={() => {
                    setSelectedUser(user);
                    setNewPassword('');
                  }}
                >
                  Alterar senha
                </button>

                <button
                  className={user.ativo ? 'danger' : 'secondary'}
                  onClick={() => changeStatus(user)}
                >
                  {user.ativo ? 'Desativar' : 'Ativar'}
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      {selectedUser && (
        <section className="panel">
          <h2>Alterar senha</h2>

          <p>
            Definir nova senha para <b>{selectedUser.nome}</b>.
          </p>

          <form onSubmit={changePassword}>
            <label>
              Nova senha
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Digite a nova senha"
                minLength={8}
                required
              />
            </label>

            <div className="actions">
              <button
                type="submit"
                className="primary"
                disabled={changingPassword}
              >
                {changingPassword ? 'Alterando...' : 'Salvar nova senha'}
              </button>

              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setSelectedUser(null);
                  setNewPassword('');
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

function PrimeiroAcesso() {
  const nav = useNavigate();

  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [loading, setLoading] = useState(false);

  async function salvarSenha(e: React.FormEvent) {
    e.preventDefault();

    if (senha.length < 6) {
      alert('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    if (senha !== confirmarSenha) {
      alert('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password: senha
    });

    setLoading(false);

    if (error) {
      alert('Erro ao definir senha: ' + error.message);
      return;
    }

    await supabase.auth.signOut();

    alert('Senha criada com sucesso! Faça seu login.');
    nav('/login');
  }

  return (
    <div className="login">
      <div className="loginbox">
        <h2>Primeiro acesso</h2>
        <p>Defina sua senha para acessar o Comanda Manager.</p>

        <form onSubmit={salvarSenha}>
          <input
            type="password"
            placeholder="Nova senha"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Confirme sua senha"
            value={confirmarSenha}
            onChange={e => setConfirmarSenha(e.target.value)}
            required
          />

          <button className="primary wide" type="submit" disabled={loading}>
            {loading ? 'Salvando...' : 'Criar senha'}
          </button>
        </form>
      </div>
    </div>
  );
}

function Guard({
  profile,
  children,
  admin = false
}: {
  profile: Profile;
  children: React.ReactNode;
  admin?: boolean;
}) {
  if (admin && profile.papel !== 'administrador') return <Navigate to="/" />;
  return <>{children}</>;
}

export default function App() {
  const [session, S] = useState<any>(null);
  const [profile, P] = useState<Profile | null>(null);
  const [loading, L] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      S(data.session);

      if (data.session) {
        const { data: p } = await supabase
          .from('perfis')
          .select('*')
          .eq('id', data.session.user.id)
          .single();

        P(p);
      }

      L(false);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, s) => {
      S(s);

      if (!s) {
        P(null);
        L(false);
      } else {
        setTimeout(() => {
          supabase
            .from('perfis')
            .select('*')
            .eq('id', s.user.id)
            .single()
            .then(({ data }) => {
              P(data);
              L(false);
            });
        }, 0);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;

    let timeoutId: number;

    async function logoutForInactivity() {
      await supabase.auth.signOut({ scope: 'local' });

      alert(
        'Sua sessão foi encerrada por uma hora de inatividade. Faça login novamente.'
      );
    }

    function resetTimer() {
      window.clearTimeout(timeoutId);

      timeoutId = window.setTimeout(logoutForInactivity, 60 * 60 * 1000);
    }

    const events: (keyof WindowEventMap)[] = [
      'click',
      'pointerdown',
      'pointermove',
      'keydown',
      'touchstart',
      'scroll'
    ];

    events.forEach(event => {
      window.addEventListener(event, resetTimer, { passive: true });
    });

    resetTimer();

    return () => {
      window.clearTimeout(timeoutId);

      events.forEach(event => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [session?.user?.id]);

  if (!configured) {
    return (
      <div className="login">
        <div className="loginbox">
          <h1>Configure o Supabase</h1>
          <p>
            Crie um arquivo .env com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.
            Consulte o README.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return <div className="login">Carregando...</div>;
  }

  return (
    <Routes>
      <Route path="/primeiro-acesso" element={<PrimeiroAcesso />} />

      <Route
        path="/login"
        element={session ? <Navigate to="/" /> : <Login />}
      />

      <Route
        path="*"
        element={
          !session ? (
            <Navigate to="/login" />
          ) : !profile || !profile.ativo ? (
            <div className="login">
              Perfil não ativo. Procure o administrador.
            </div>
          ) : (
            <AppShell profile={profile}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/pedidos" element={<Orders />} />
                <Route path="/novo" element={<NewOrder />} />
                <Route path="/pedido/:id" element={<OrderDetail />} />

                <Route
                  path="/produtos"
                  element={
                    <Guard profile={profile} admin>
                      <Products />
                    </Guard>
                  }
                />

                <Route
                  path="/relatorios"
                  element={
                    <Guard profile={profile} admin>
                      <Reports />
                    </Guard>
                  }
                />

                <Route
                  path="/usuarios"
                  element={
                    <Guard profile={profile} admin>
                      <UsersPage />
                    </Guard>
                  }
                />

                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </AppShell>
          )
        }
      />
    </Routes>
  );
}
