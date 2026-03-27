// Cloud data layer for products and page content
// Pure JS (no <script> tags). Requires supabase client (supabase-init.js) and CDN lib in <head>.

const Store = (() => {
  const BUCKET = 'images';
  const PLACEHOLDER = 'placeholder.jpg';

  const toJson = (v) => (v == null ? null : Array.isArray(v) ? v : [v]);

  async function sp() {
    if (window.__supabaseClient) return window.__supabaseClient;
    await new Promise(res => window.addEventListener('supabase-ready', res, { once:true }));
    return window.__supabaseClient;
  }

  function logErr(where, err){ console.error(`[Store:${where}]`, err?.message || err); }

  function normalizeProfile(raw){
    const p = raw || {};
    const address = (p.address || '').trim();
    const parts = address ? address.split(' ').filter(Boolean) : [];
    return {
      lastName: p.lastName || p.last_name || '',
      firstName: p.firstName || p.first_name || '',
      middleName: p.middleName || p.middle_name || '',
      phone: (p.phone || '').trim(),
      country: p.country || '',
      city: p.city || '',
      street: p.street || parts[0] || '',
      house: p.house || parts[1] || '',
      apartment: p.apartment || parts[2] || '',
      postalCode: p.postalCode || p.postal_code || '',
      email: p.email || '',
      messenger: p.messenger || ''
    };
  }

  async function currentUser() {
    try {
      const supabase = await sp();
      const { data: { user } } = await supabase.auth.getUser();
      return user || null;
    } catch(e){ logErr('currentUser', e); return null; }
  }

  async function login(email, password) {
    try {
      const supabase = await sp();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch(e){ logErr('login', e); throw e; }
  }

  async function logout() {
    try { const supabase = await sp(); await supabase.auth.signOut(); }
    catch(e){ logErr('logout', e); throw e; }
  }

  async function uploadImages(fileList) {
    const user = await currentUser();
    if (!user) throw new Error('Требуется вход');
    const files = Array.from(fileList || []);
    const urls = [];
    for (const f of files) {
      const supabase = await sp();
      const path = `${user.id}/${Date.now()}-${(f.name || 'image').replace(/[^\w.\-]+/g,'_')}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, f, { upsert: false, contentType: f.type || 'application/octet-stream' });
      if (error) throw error;
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      urls.push(data.publicUrl);
    }
    return urls;
  }

  async function saveProduct(p) {
    // normalize and prune to avoid schema mismatch; prevent spam inserts
    const allowed = new Set(['id','name','description','price','category','material','season','style','country','washing','composition','care','sizes','colors','images','out_of_stock','outOfStock']);
    const base = {};
    for (const k in p) if (allowed.has(k)) base[k] = p[k];
    if (p.id != null && !isNaN(Number(p.id))) base.id = Number(p.id);
    base.images = toJson(base.images) || [PLACEHOLDER];
    base.sizes = toJson(base.sizes);
    base.colors = toJson(base.colors);
    // map camelCase to snake_case for DB
    if ('outOfStock' in p) base.out_of_stock = !!p.outOfStock;

    // robust write with column-pruning on unknown-column errors
    async function writeOnce(payload, isUpdate) {
      if (isUpdate) {
        const supabase = await sp();
        return supabase.from('products').update(payload).eq('id', payload.id).select().maybeSingle();
      } else {
        const supabase = await sp();
        return supabase.from('products').insert(payload).select().single();
      }
    }

    async function safeWrite(payload, isUpdate, attempts = 0) {
      const { data, error } = await writeOnce(payload, isUpdate);
      if (!error) return data || payload;
      // Try to detect missing column and remove it
      const msg = String(error.message || error?.hint || '');
      const m = msg.match(/\'([^']+)\'\s+column/i);
      if (m && attempts < 10) {
        const col = m[1];
        const next = { ...payload };
        delete next[col];
        return safeWrite(next, isUpdate, attempts + 1);
      }
      throw error;
    }

    // Use UPSERT to avoid 406 when row doesn't exist yet
    async function upsertOnce(payload){
      const supabase = await sp();
      return supabase.from('products').upsert(payload, { onConflict: 'id' }).select().single();
    }
    async function safeUpsert(payload, attempts=0){
      const { data, error } = await upsertOnce(payload);
      if (!error) return data || payload;
      const msg = String(error.message||error?.hint||'');
      const m = msg.match(/\'([^']+)\'\s+column/i);
      if (m && attempts < 10){
        const col = m[1];
        const next = { ...payload }; delete next[col];
        return safeUpsert(next, attempts+1);
      }
      // Do not remove id automatically to avoid дубликаты пачками
      throw error;
    }

    const result = await safeUpsert(base);
    return result?.id || base.id;
  }

  async function listProducts() {
    const supabase = await sp();
    const { data, error } = await supabase.from('products').select('*').order('id');
    if (error) throw error;
    const rows = data || [];
    return rows.map(r => ({ ...r, outOfStock: !!(r.out_of_stock ?? r.outOfStock) }));
  }

  async function getProduct(id) {
    const supabase = await sp();
    const { data, error } = await supabase.from('products').select('*').eq('id', id).single();
    if (error) throw error;
    return data ? { ...data, outOfStock: !!(data.out_of_stock ?? data.outOfStock) } : data;
  }

  function subscribeProducts(onChange) {
    const supabase = await sp();
    const ch = supabase
      .channel('products-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, onChange)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }

  // Page content (banners, transitions, about/main blocks)
  async function loadContent(key) {
    try {
      const supabase = await sp();
      const { data, error } = await supabase
        .from('page_content')
        .select('key,data,updated_at')
        .eq('key', key)
        .maybeSingle();
      if (error) throw error;
      return data ? data.data : null;
    } catch (e) {
      console.warn('page_content read fail', e.message);
      return null;
    }
  }

  async function saveContent(key, dataJson) {
    const supabase = await sp();
    const { error } = await supabase.from('page_content')
      .upsert({ key, data: dataJson, updated_at: new Date().toISOString() });
    if (error) throw error;
  }

  function subscribeContent(onChange) {
    const supabase = await sp();
    const ch = supabase
      .channel('content-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'page_content' }, onChange)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }

  // Orders / Appeals / Events (for online admin)
  async function listOrders(userEmail = null) {
    try {
      // Если передан email пользователя, фильтруем по нему
      if (userEmail) {
        const supabase = await sp();
        let resp = await supabase
          .from('orders')
          .select('*')
          .eq('user_email', userEmail)
          .order('created_at', { ascending: false });
        
        if (resp.error) {
          resp = await supabase
            .from('orders')
            .select('*')
            .eq('user_email', userEmail)
            .order('id', { ascending: false });
        }
        
        if (resp.error) {
          // final fallback without order
          resp = await supabase
            .from('orders')
            .select('*')
            .eq('user_email', userEmail);
        }
        
        if (resp.error) throw resp.error;
        const rows = resp.data || [];
        
        // Normalize to UI shape while keeping legacy snake_case for compatibility
        return rows.map(r => ({
          id: r.id,
          orderNumber: r.order_number || r.orderNumber,
          userEmail: r.user_email || r.userEmail,
          userId: r.user_id || r.userId,
          // keep legacy fields to not break old filters
          user_email: r.user_email,
          user_id: r.user_id,
          userProfile: normalizeProfile(r.user_profile || r.userProfile || {}),
          items: r.items || [],
          subtotal: r.subtotal || 0,
          shipping: r.shipping || 0,
          discount: r.discount || 0,
          total: r.total || 0,
          status: r.status || 'В сборке',
          promoCode: r.promo_code || r.promoCode || null,
          trackingNumber: r.tracking_number || r.trackingNumber || null,
          trackingLink: r.tracking_link || r.trackingLink || null,
          trackingConfirmed: (r.tracking_confirmed ?? r.trackingConfirmed ?? false),
          created_at: r.created_at || null,
          date: r.date || r.created_at || null
        }));
      } else {
        // Для админ панели - загружаем все заказы
        const supabase = await sp();
        let resp = await supabase.from('orders').select('*').order('created_at', { ascending: false });
        if (resp.error) {
          resp = await supabase.from('orders').select('*').order('id', { ascending: false });
          if (resp.error) {
            // final fallback without order
            resp = await supabase.from('orders').select('*');
          }
        }
        if (resp.error) throw resp.error;
        const rows = resp.data || [];
        // Normalize to UI shape while keeping legacy snake_case for compatibility
        return rows.map(r => ({
          id: r.id,
          orderNumber: r.order_number || r.orderNumber,
          userEmail: r.user_email || r.userEmail,
          userId: r.user_id || r.userId,
          // keep legacy fields to not break old filters
          user_email: r.user_email,
          user_id: r.user_id,
          userProfile: normalizeProfile(r.user_profile || r.userProfile || {}),
          items: r.items || [],
          subtotal: r.subtotal || 0,
          shipping: r.shipping || 0,
          discount: r.discount || 0,
          total: r.total || 0,
          status: r.status || 'В сборке',
          promoCode: r.promo_code || r.promoCode || null,
          trackingNumber: r.tracking_number || r.trackingNumber || null,
          trackingLink: r.tracking_link || r.trackingLink || null,
          trackingConfirmed: (r.tracking_confirmed ?? r.trackingConfirmed ?? false),
          created_at: r.created_at || null,
          date: r.date || r.created_at || null
        }));
      }
    } catch (error) {
      console.error('❌ Ошибка загрузки заказов:', error);
      return [];
    }
  }

  async function listAppeals() {
    // Загружаем обращения с правильной сортировкой и обработкой статусов
    try {
      const supabase = await sp();
      let resp = await supabase
        .from('contact_forms')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (resp.error) {
        // Фолбэк на сортировку по id
        resp = await supabase
          .from('contact_forms')
          .select('*')
          .order('id', { ascending: false });
      }
      
      if (resp.error) {
        console.error('❌ Ошибка загрузки обращений:', resp.error);
        throw resp.error;
      }
      
      const rows = resp.data || [];
      console.log(`📊 Загружено ${rows.length} обращений из Supabase`);
      
      // Нормализуем данные для UI
      return rows.map(r => ({
        ...r,
        id: r.id,
        appeal_number: r.appeal_number || `#${r.id}`,
        name: r.name || '',
        surname: r.surname || '',
        email: r.email || '',
        topic: r.topic || '',
        message: r.message || '',
        status: r.status || 'new',
        created_at: r.created_at || r.date || r.timestamp || new Date().toISOString(),
        updated_at: r.updated_at || null
      }));
      
    } catch (error) {
      console.error('❌ Ошибка в listAppeals:', error);
      throw error;
    }
  }

  async function logEvent(eventType, page, meta) {
    const supabase = await sp();
    return supabase.from('events').insert({ event_type: eventType, page, meta: meta || {} });
  }

  // Orders CRUD
  async function createOrder(orderUi){
    try {
      // Получаем текущего пользователя для привязки заказа
      const user = await currentUser();
      
      // map UI payload → DB columns (snake_case). Не пишем поле date — полагаемся на created_at
      const base = {
        order_number: orderUi.orderNumber,
        user_email: orderUi.userEmail || (user ? user.email : null),
        user_id: orderUi.userId || (user ? user.id : null),
        user_profile: orderUi.userProfile || {},
        items: orderUi.items || [],
        subtotal: orderUi.subtotal || 0,
        shipping: orderUi.shipping || 0,
        discount: orderUi.discount || 0,
        total: orderUi.total || 0,
        status: orderUi.status || 'В сборке',
        promo_code: orderUi.promoCode || null,
        tracking_number: orderUi.trackingNumber || null,
        tracking_link: orderUi.trackingLink || null,
        tracking_confirmed: orderUi.trackingConfirmed || false
      };
      
      // Проверяем, что у нас есть email пользователя
      if (!base.user_email) {
        throw new Error('Email пользователя обязателен для создания заказа');
      }
      
      async function safeInsert(payload, attempts = 0){
        const supabase = await sp();
        const { data, error } = await supabase.from('orders').insert(payload).select().single();
        if (!error) return data || payload;
        // Если схема отличается — аккуратно удаляем неизвестную колонку и пробуем снова
        const msg = String(error.message || error?.hint || '');
        const m = msg.match(/column\s+\"?(\w+)\"?|\'([^']+)\'\s+column/i);
        const offending = (m && (m[1] || m[2])) ? (m[1] || m[2]) : null;
        if (offending && offending in payload && attempts < 10){
          const next = { ...payload }; delete next[offending];
          return safeInsert(next, attempts + 1);
        }
        throw error;
      }
      
      return await safeInsert(base);
    } catch (error) {
      console.error('❌ Ошибка создания заказа:', error);
      throw error;
    }
  }
  async function updateOrder(orderId, patch){
    const row = {};
    if ('status' in patch) row.status = patch.status;
    if ('trackingNumber' in patch) row.tracking_number = patch.trackingNumber;
    if ('trackingLink' in patch) row.tracking_link = patch.trackingLink;
    if ('trackingConfirmed' in patch) row.tracking_confirmed = patch.trackingConfirmed;
    const supabase = await sp();
    const { data, error } = await supabase.from('orders').update(row).eq('id', orderId).select().maybeSingle();
    if (error) throw error;
    return data;
  }

  // Appeals create
  async function createAppeal(appealUi){
    // Создаем обращение с правильной структурой данных
    const payload = {
      appeal_number: appealUi.appealNumber || `#${Date.now()}`,
      name: appealUi.name || '',
      surname: appealUi.surname || '',
      email: appealUi.email || '',
      topic: appealUi.topic || '',
      message: appealUi.message || '',
      status: appealUi.status || 'new',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    
    try {
      const supabase = await sp();
      const { data, error } = await supabase
        .from('contact_forms')
        .insert(payload)
        .select()
        .single();
      
      if (error) {
        console.error('❌ Ошибка создания обращения:', error);
        throw error;
      }
      
      console.log('✅ Обращение создано в Supabase:', data);
      return data;
      
    } catch (error) {
      console.error('❌ Ошибка в createAppeal:', error);
      throw error;
    }
  }

  async function updateAppeal(appealId, patch){
    // Обновляем статус обращения с правильной обработкой ошибок
    const row = {};
    if ('status' in patch) row.status = patch.status;
    if ('appealNumber' in patch) row.appeal_number = patch.appealNumber;
    
    // Добавляем updated_at для отслеживания изменений
    row.updated_at = new Date().toISOString();

    try {
      // 1) Пробуем обычный UPDATE
      const supabase = await sp();
      const { data, error } = await supabase
        .from('contact_forms')
        .update(row)
        .eq('id', appealId)
        .select()
        .single();
      
      if (!error) {
        console.log(`✅ Статус обращения ${appealId} обновлен в Supabase:`, data);
        return data;
      }
      
      // 2) Если UPDATE не сработал, пробуем UPSERT
      console.log(`⚠️ UPDATE не сработал, пробуем UPSERT для обращения ${appealId}:`, error);
      const { data: upsertData, error: upsertError } = await (await sp())
        .from('contact_forms')
        .upsert({ id: appealId, ...row }, { onConflict: 'id' })
        .select()
        .single();
      
      if (upsertError) {
        console.error(`❌ Ошибка UPSERT для обращения ${appealId}:`, upsertError);
        throw upsertError;
      }
      
      console.log(`✅ Статус обращения ${appealId} обновлен через UPSERT:`, upsertData);
      return upsertData;
      
    } catch (error) {
      console.error(`❌ Ошибка обновления обращения ${appealId}:`, error);
      throw error;
    }
  }

  // Promo codes
  function mapPromoDbToUi(r){
    return {
      id: r.id,
      code: r.code,
      type: r.type || r.discount_type || r.promo_type || 'percentage',
      value: r.value,
      startDate: r.start_date || r.startDate,
      endDate: r.end_date || r.endDate,
      usageCount: r.usage_count ?? r.usageCount ?? 0,
      createdAt: r.created_at || r.createdAt
    };
  }
  function mapPromoUiToDb(u){
    return {
      id: u.id || undefined,
      code: u.code,
      // Пробуем разные варианты названия колонки типа скидки
      discount_type: (u.type === 'percent' ? 'percentage' : u.type),
      // Дублируем в поле type на случай иной схемы
      type: (u.type === 'percent' ? 'percentage' : u.type),
      value: u.value,
      start_date: u.startDate,
      end_date: u.endDate,
      usage_count: u.usageCount ?? 0,
      created_at: u.createdAt || new Date().toISOString()
    };
  }
  async function listPromocodes(){
    // Пытаемся упорядочить по created_at, затем по id, затем без сортировки
    const supabase = await sp();
    let resp = await supabase.from('promo_codes').select('*').order('created_at', { ascending: false });
    if (resp.error) {
      resp = await supabase.from('promo_codes').select('*').order('id', { ascending: false });
      if (resp.error) {
        resp = await supabase.from('promo_codes').select('*');
      }
    }
    if (resp.error) throw resp.error;
    return (resp.data||[]).map(mapPromoDbToUi);
  }
  async function savePromocode(ui){
    const row = mapPromoUiToDb(ui);

    // Конструируем максимально полный payload; неизвестные поля будем удалять на лету
    function buildPayload(){
      return {
        code: row.code,
        discount_type: row.discount_type,
        type: row.type,
        value: row.value,
        start_date: row.start_date,
        end_date: row.end_date,
        usage_count: row.usage_count,
        created_at: row.created_at
      };
    }

    async function safeUpdateById(id, payload, attempts = 0){
      const { data, error } = await (await sp()).from('promo_codes').update(payload).eq('id', id).select().maybeSingle();
      if (!error) return data || { id, ...payload };
      const msg = String(error.message || error?.hint || '');
      const m = msg.match(/Could not find the '([^']+)' column|column\s+\"?(\w+)\"?\s+of\s+'promo_codes'|column\s+\"?(\w+)\"?/i);
      const offending = (m && (m[1]||m[2]||m[3])) ? (m[1]||m[2]||m[3]) : null;
      if (offending && offending in payload && attempts < 10){
        const next = { ...payload }; delete next[offending];
        return safeUpdateById(id, next, attempts + 1);
      }
      throw error;
    }

    async function safeInsert(payload, attempts = 0){
      const { data, error } = await (await sp()).from('promo_codes').insert(payload).select().single();
      if (!error) return data || payload;
      const msg = String(error.message || error?.hint || '');
      // если требуется явный id
      const needId = /null value in column \"id\"|violates not-null constraint|column \"id\".*not exist|id.*required/i.test(msg);
      if (needId) {
        const generatedId = ui.id || row.id || row.code || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()));
        const r2 = await window.supabase.from('promo_codes').insert({ id: generatedId, ...payload }).select().single();
        if (!r2.error) return r2.data || { id: generatedId, ...payload };
        // пробуем продолжить с удалением неизвестной колонки
        const msg2 = String(r2.error.message || r2.error?.hint || '');
        const n2 = msg2.match(/Could not find the '([^']+)' column|column\s+\"?(\w+)\"?/i);
        const off2 = (n2 && (n2[1]||n2[2])) ? (n2[1]||n2[2]) : null;
        if (off2 && off2 in payload && attempts < 10){
          const next = { ...payload }; delete next[off2];
          return safeInsert(next, attempts + 1);
        }
        throw r2.error;
      }
      // удаляем неизвестную колонку и пробуем снова
      const m = msg.match(/Could not find the '([^']+)' column|column\s+\"?(\w+)\"?/i);
      const offending = (m && (m[1]||m[2])) ? (m[1]||m[2]) : null;
      if (offending && offending in payload && attempts < 10){
        const next = { ...payload }; delete next[offending];
        return safeInsert(next, attempts + 1);
      }
      throw error;
    }

    // 1) Если передан id — безопасно обновляем по нему
    if (ui.id) {
      try {
        const updated = await safeUpdateById(ui.id, buildPayload());
        return mapPromoDbToUi(updated);
      } catch(_) { /* продолжим как вставка */ }
    }

    // 2) Если нет id, но есть запись с таким кодом — обновим её
    try {
      const existing = await (await sp()).from('promo_codes').select('id').eq('code', row.code).maybeSingle();
      if (!existing.error && existing.data && existing.data.id != null){
        const updated = await safeUpdateById(existing.data.id, buildPayload());
        return mapPromoDbToUi(updated);
      }
    } catch(_) { /* игнорируем и пробуем вставить */ }

    // 3) Вставка с безопасным удалением неизвестных колонок
    const inserted = await safeInsert(buildPayload());
    return mapPromoDbToUi(inserted);
  }
  async function deletePromocode(id){
    const { error } = await (await sp()).from('promo_codes').delete().eq('id', id);
    if (error) throw error;
  }

  // Discounts
  function mapDiscountDbToUi(r){
    return {
      id: r.id,
      productId: String(r.product_id ?? r.productId ?? ''),
      type: r.type,
      value: r.value,
      startDate: r.start_date || r.startDate,
      endDate: r.end_date || r.endDate,
      createdAt: r.created_at || r.createdAt
    };
  }
  function mapDiscountUiToDb(u){
    return {
      // если id пустой, оставим undefined, чтобы СУБД могла сгенерировать
      id: u.id || undefined,
      product_id: u.productId,
      type: u.type,
      value: u.value,
      start_date: u.startDate,
      end_date: u.endDate,
      created_at: u.createdAt || new Date().toISOString()
    };
  }
  async function listDiscounts(){
    const { data, error } = await (await sp()).from('discounts').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return (data||[]).map(mapDiscountDbToUi);
  }
  async function saveDiscount(ui){
    const row = mapDiscountUiToDb(ui);
    if (ui.id) {
      // Пытаемся обновить по id
      const upd = await (await sp()).from('discounts').update({
        product_id: row.product_id,
        type: row.type,
        value: row.value,
        start_date: row.start_date,
        end_date: row.end_date,
        created_at: row.created_at
      }).eq('id', ui.id).select().maybeSingle();
      if (!upd.error && (upd.data || upd.count === 1)) {
        return mapDiscountDbToUi(upd.data || { ...row, id: ui.id });
      }
      // Если обновить не удалось (нет строки) — вставляем без id (пусть БД сгенерирует)
    }
    const ins = await (await sp()).from('discounts').insert({
      product_id: row.product_id,
      type: row.type,
      value: row.value,
      start_date: row.start_date,
      end_date: row.end_date,
      created_at: row.created_at
    }).select().single();
    if (ins.error) throw ins.error;
    return mapDiscountDbToUi(ins.data);
  }
  async function deleteDiscount(id){
    const { error } = await (await sp()).from('discounts').delete().eq('id', id);
    if (error) throw error;
  }

  // Profile functions
  async function getProfile(userId) {
    const { data, error } = await window.supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function updateProfile(userId, profileData) {
    const { data, error } = await window.supabase.from('profiles').update(profileData).eq('id', userId).select().single();
    if (error) throw error;
    return data;
  }

  async function createProfile(userId, profileData) {
    const { data, error } = await window.supabase.from('profiles').insert({ id: userId, ...profileData }).select().single();
    if (error) throw error;
    return data;
  }

  return { currentUser, login, logout, uploadImages, saveProduct, listProducts, getProduct, subscribeProducts, loadContent, saveContent, subscribeContent, listOrders, listAppeals, logEvent, listPromocodes, savePromocode, deletePromocode, listDiscounts, saveDiscount, deleteDiscount, createOrder, updateOrder, createAppeal, updateAppeal, getProfile, updateProfile, createProfile, PLACEHOLDER };
})();

window.Store = Store;


