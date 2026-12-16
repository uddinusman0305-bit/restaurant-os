-- Restaurant OS demo seed for org 'Zaiqa Mahal' (idempotent-ish: guarded inserts).
-- Run once in Supabase SQL Editor AFTER schema + grants. Safe to re-run:
-- existing rows (by name / idempotency key) are skipped.
do $$
declare
  v_org uuid; v_rest uuid; v_branch uuid; v_cat uuid; v_prod uuid; v_ing uuid; v_recipe uuid;
  v_sup uuid; v_cust uuid; v_order uuid; v_base_no bigint; i int; d int;
  r record;
begin
  select id into v_org from organizations where name = 'Zaiqa Mahal' limit 1;
  if v_org is null then raise exception 'Organization Zaiqa Mahal not found - sign up / onboarding first'; end if;
  select id into v_rest from restaurants where organization_id = v_org order by created_at limit 1;
  select id into v_branch from branches where organization_id = v_org order by created_at limit 1;

  -- Extra branches (5 cities like the preview)
  insert into branches (organization_id, restaurant_id, name, city, phone)
  select v_org, v_rest, x.name, x.city, '+92 370 5891098' from (values
    ('Clifton Branch','Karachi'), ('F-7 Branch','Islamabad'),
    ('University Road Branch','Peshawar'), ('Kohinoor City Branch','Faisalabad')) as x(name, city)
  where not exists (select 1 from branches b where b.restaurant_id = v_rest and b.name = x.name);

  -- Tax 5% PRA if none active
  if not exists (select 1 from tax_configurations where organization_id = v_org and is_active) then
    insert into tax_configurations (organization_id, authority, rate_bps, is_active) values (v_org, 'PRA', 500, true);
  end if;

  -- Categories + products (name, category, price Rs, station)
  for r in select * from (values
    ('Biryani & Rice','Chicken Biryani',450,'rice'), ('Biryani & Rice','Beef Biryani',550,'rice'),
    ('Biryani & Rice','Chicken Pulao',420,'rice'), ('Karahi & BBQ','Chicken Karahi (Half)',1450,'karahi'),
    ('Karahi & BBQ','Chicken Tikka',380,'grill'), ('Karahi & BBQ','Seekh Kebab (4 pc)',520,'grill'),
    ('Karahi & BBQ','Malai Boti',650,'grill'), ('Fast Food','Zinger Burger',480,'fryer'),
    ('Fast Food','Loaded Fries',350,'fryer'), ('Fast Food','Chicken Shawarma',320,'grill'),
    ('Breads','Naan',60,'tandoor'), ('Breads','Garlic Naan',120,'tandoor'), ('Breads','Roti',30,'tandoor'),
    ('Drinks & Desserts','Mint Margarita',250,'bar'), ('Drinks & Desserts','Sweet Lassi',200,'bar'),
    ('Drinks & Desserts','Kheer',180,'bar'), ('Drinks & Desserts','Soft Drink 345ml',120,'bar')
  ) as t(cat, name, price, station) loop
    select id into v_cat from categories where restaurant_id = v_rest and name = r.cat;
    if v_cat is null then
      insert into categories (organization_id, restaurant_id, name) values (v_org, v_rest, r.cat) returning id into v_cat;
    end if;
    insert into products (organization_id, restaurant_id, category_id, name, base_price_paisa, kitchen_station, prep_minutes)
    select v_org, v_rest, v_cat, r.name, r.price * 100, r.station, 15
    where not exists (select 1 from products p where p.restaurant_id = v_rest and p.name = r.name and p.deleted_at is null);
  end loop;

  -- Variants for biryani/karahi
  insert into product_variants (organization_id, product_id, name, price_delta_paisa)
  select v_org, p.id, x.vname, x.delta * 100 from products p
  join (values ('Chicken Biryani','Large',200), ('Beef Biryani','Large',250),
               ('Chicken Karahi (Half)','Full',1300)) as x(pname, vname, delta) on x.pname = p.name
  where p.restaurant_id = v_rest
    and not exists (select 1 from product_variants v where v.product_id = p.id and v.name = x.vname);

  -- Add-ons
  insert into addons (organization_id, restaurant_id, name, price_paisa)
  select v_org, v_rest, x.name, x.price * 100 from (values
    ('Extra Raita',60), ('Extra Salad',80), ('Cheese Slice',100), ('Extra Chicken Piece',180)) as x(name, price)
  where not exists (select 1 from addons a where a.restaurant_id = v_rest and a.name = x.name);

  -- Ingredients + opening stock on first branch (qty base units, cost Rs per base unit)
  for r in select * from (values
    ('Basmati Rice','g',50000,0.32,5000), ('Chicken','g',40000,0.55,5000), ('Beef','g',20000,0.95,3000),
    ('Cooking Oil','ml',20000,0.45,2000), ('Onion','g',15000,0.12,2000), ('Tomato','g',12000,0.15,2000),
    ('Yogurt','g',10000,0.22,1500), ('Flour (Atta)','g',40000,0.11,5000), ('Potato','g',20000,0.09,3000),
    ('Milk','ml',15000,0.18,2000), ('Sugar','g',8000,0.16,1000), ('Mint','g',800,0.30,500)
  ) as t(name, unit, qty, cost_rs, min_stock) loop
    select id into v_ing from ingredients where restaurant_id = v_rest and name = r.name;
    if v_ing is null then
      insert into ingredients (organization_id, restaurant_id, name, base_unit, min_stock_base_units)
      values (v_org, v_rest, r.name, r.unit, r.min_stock) returning id into v_ing;
    end if;
    insert into inventory (organization_id, branch_id, ingredient_id, qty_base_units, avg_cost_paisa_per_base_unit)
    select v_org, v_branch, v_ing, r.qty, r.cost_rs * 100
    where not exists (select 1 from inventory i where i.branch_id = v_branch and i.ingredient_id = v_ing);
    insert into stock_movements (organization_id, branch_id, ingredient_id, delta_base_units, reason, idempotency_key)
    select v_org, v_branch, v_ing, r.qty, 'purchase', 'seed:opening:' || v_ing::text
    where not exists (select 1 from stock_movements m where m.organization_id = v_org and m.idempotency_key = 'seed:opening:' || v_ing::text);
  end loop;

  -- Recipes (product, ingredient, qty per plate)
  for r in select * from (values
    ('Chicken Biryani','Basmati Rice',250), ('Chicken Biryani','Chicken',180), ('Chicken Biryani','Cooking Oil',30),
    ('Chicken Biryani','Onion',50), ('Chicken Biryani','Yogurt',40),
    ('Beef Biryani','Basmati Rice',250), ('Beef Biryani','Beef',170), ('Beef Biryani','Cooking Oil',30),
    ('Chicken Karahi (Half)','Chicken',500), ('Chicken Karahi (Half)','Tomato',200), ('Chicken Karahi (Half)','Cooking Oil',60),
    ('Chicken Tikka','Chicken',250), ('Seekh Kebab (4 pc)','Beef',200), ('Naan','Flour (Atta)',120),
    ('Garlic Naan','Flour (Atta)',120), ('Loaded Fries','Potato',250), ('Sweet Lassi','Milk',300),
    ('Sweet Lassi','Sugar',30), ('Kheer','Milk',200), ('Kheer','Sugar',40), ('Mint Margarita','Mint',20)
  ) as t(pname, iname, qty) loop
    select id into v_prod from products where restaurant_id = v_rest and name = r.pname and deleted_at is null;
    select id into v_ing from ingredients where restaurant_id = v_rest and name = r.iname;
    if v_prod is not null and v_ing is not null then
      select id into v_recipe from recipes where product_id = v_prod and is_active limit 1;
      if v_recipe is null then
        insert into recipes (organization_id, product_id) values (v_org, v_prod) returning id into v_recipe;
      end if;
      insert into recipe_ingredients (organization_id, recipe_id, ingredient_id, qty_base_units)
      values (v_org, v_recipe, v_ing, r.qty)
      on conflict (recipe_id, ingredient_id) do nothing;
    end if;
  end loop;

  -- Tables T1..T8
  insert into restaurant_tables (organization_id, branch_id, label, capacity, status)
  select v_org, v_branch, 'T' || g, case when g <= 4 then 4 else 6 end, 'available' from generate_series(1, 8) g
  where not exists (select 1 from restaurant_tables t where t.branch_id = v_branch and t.label = 'T' || g);

  -- Suppliers, customers, employees, promotion
  insert into suppliers (organization_id, name, contact_name, phone)
  select v_org, x.name, x.contact, x.phone from (values
    ('Al-Noor Traders','Haji Sahab','0321-5550101'), ('Fresh Farms Poultry','Bilal','0333-5550102'),
    ('City Meat House','Usman','0300-5550103')) as x(name, contact, phone)
  where not exists (select 1 from suppliers s where s.organization_id = v_org and s.name = x.name);

  insert into customers (organization_id, full_name, phone, membership_level, loyalty_points)
  select v_org, x.name, x.phone, x.level, x.pts from (values
    ('Ali Raza','0321-1002001','gold',340), ('Fatima Noor','0333-1002002','silver',180),
    ('Hassan Sheikh','0300-1002003','standard',45), ('Ayesha Khan','0345-1002004','vip',620)) as x(name, phone, level, pts)
  where not exists (select 1 from customers c where c.organization_id = v_org and c.phone = x.phone);

  insert into employees (organization_id, branch_id, full_name, phone, position, monthly_salary_paisa)
  select v_org, v_branch, x.name, x.phone, x.pos, x.salary * 100 from (values
    ('Ahmed Raza Khan','0370-5891098','Owner',0), ('Imran Ali','0321-2003001','Branch Manager',90000),
    ('Shazia Bibi','0333-2003002','Cashier',45000), ('Ustad Kareem','0300-2003003','Chef',110000),
    ('Nadeem Akhtar','0345-2003004','Waiter',38000), ('Waqas Ahmed','0312-2003005','Delivery Rider',42000)) as x(name, phone, pos, salary)
  where not exists (select 1 from employees e where e.organization_id = v_org and e.full_name = x.name and e.deleted_at is null);

  insert into promotions (organization_id, code, name, kind, value_bps, is_active)
  select v_org, 'FAMILY20', 'Family Weekend 20% off', 'percent', 2000, true
  where not exists (select 1 from promotions p where p.organization_id = v_org and p.code = 'FAMILY20');

  -- Demo orders: ~4/day for last 7 days (guarded by idempotency key), with items+payments
  select coalesce(max(order_no), 0) into v_base_no from orders where branch_id = v_branch;
  for d in 0..6 loop
    for i in 1..4 loop
      if exists (select 1 from orders where organization_id = v_org and idempotency_key = 'seed:order:' || d || ':' || i) then
        continue;
      end if;
      v_base_no := v_base_no + 1;
      insert into orders (organization_id, branch_id, order_no, type, status, subtotal_paisa, discount_paisa,
        tax_paisa, total_paisa, idempotency_key, created_at, updated_at)
      values (v_org, v_branch, v_base_no,
        (array['dine_in','takeaway','delivery','dine_in'])[i],
        case when d = 0 and i <= 2 then 'preparing' else 'completed' end,
        0, 0, 0, 0, 'seed:order:' || d || ':' || i,
        now() - (d || ' days')::interval - ((4 - i) * 2 || ' hours')::interval, now())
      returning id into v_order;
      -- 2 items per order, rotating menu
      insert into order_items (organization_id, order_id, product_id, name_snapshot, qty, unit_price_paisa, item_status, kitchen_station)
      select v_org, v_order, p.id, p.name, 1 + ((d + i) % 3), p.base_price_paisa, 'served', p.kitchen_station
      from products p where p.restaurant_id = v_rest and p.deleted_at is null
      order by md5(p.id::text || d::text || i::text) limit 2;
      update orders o set
        subtotal_paisa = sub.s, tax_paisa = round(sub.s * 0.05), total_paisa = sub.s + round(sub.s * 0.05)
      from (select coalesce(sum(qty * unit_price_paisa), 0) as s from order_items where order_id = v_order) sub
      where o.id = v_order;
      insert into payments (organization_id, order_id, method, amount_paisa, idempotency_key)
      select v_org, v_order, (array['cash','jazzcash','card','easypaisa'])[i], total_paisa, 'seed:pay:' || d || ':' || i
      from orders where id = v_order;
      insert into financial_transactions (organization_id, branch_id, kind, amount_paisa, reference_type, reference_id)
      select v_org, v_branch, 'sale', total_paisa, 'order', v_order from orders where id = v_order;
    end loop;
  end loop;

  -- Demo expenses (guarded by note)
  insert into expenses (organization_id, branch_id, category, amount_paisa, incurred_on, note)
  select v_org, v_branch, x.cat, x.amt * 100, current_date - x.days_ago, x.note from (values
    ('electricity', 18500, 2, 'LESCO bill (demo)'), ('gas', 9200, 3, 'SNGPL bill (demo)'),
    ('rent', 120000, 5, 'Monthly rent (demo)'), ('marketing', 5000, 1, 'Facebook ads (demo)')) as x(cat, amt, days_ago, note)
  where not exists (select 1 from expenses e where e.organization_id = v_org and e.note = x.note);

  raise notice 'Demo seed complete for org %', v_org;
end $$;
