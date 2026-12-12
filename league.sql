-- Online companies are opt-in. Private simulation and profile data stay separate.
create schema ambrel_game;
revoke all on schema ambrel_game from public,anon,authenticated;
grant usage on schema ambrel_game to authenticated;

create table ambrel_game.teams(
 id int generated always as identity primary key,
 title text unique not null check(length(title) between 2 and 32),
 investment int not null default 0,
 pool int not null default 0 check(pool between 0 and 10000),
 project int not null default 0,
 support int not null default 100 check(support between 0 and 500),
 news text not null default ''
);
create table ambrel_game.players(
 uid uuid primary key references auth.users(id) on delete cascade,
 id int generated always as identity unique,
 company text not null check(length(company) between 2 and 32),
 logo text not null check(length(logo) between 1 and 5),
 color text not null check(color ~ '^#[a-fA-F0-9]{6}$'),
 team int references ambrel_game.teams,
 cash bigint not null default 12000 check(cash>=0),
 energy int not null default 40 check(energy>=0),
 wind int not null default 1, solar int not null default 1,
 hydro int not null default 0, cities int not null default 1,
 tech int not null default 0, upgrade int not null default 0,
 xp int not null default 0, turns int not null default 0,
 profit bigint not null default 0, served bigint not null default 0,
 demand bigint not null default 0, green bigint not null default 0,
 weather int not null default 0, damaged boolean not null default false,
 auto boolean not null default true, last jsonb,
 day date, jobs int not null default 0, daily_mwh int not null default 0,
 claimed boolean not null default false, played timestamptz, sent timestamptz
);
create index player_team on ambrel_game.players(team);
create table ambrel_game.offers(
 id int generated always as identity primary key,
 seller int not null references ambrel_game.players(id) on delete cascade,
 qty int not null check(qty between 1 and 500),
 price int not null check(price between 5 and 80)
);
create index offers_seller on ambrel_game.offers(seller);
create table ambrel_game.contacts(
 sender int references ambrel_game.players(id) on delete cascade,
 recipient int references ambrel_game.players(id) on delete cascade,
 accepted boolean not null default false,
 primary key(sender,recipient), check(sender<>recipient)
);
create index contacts_recipient on ambrel_game.contacts(recipient);
create table ambrel_game.letters(
 id bigint generated always as identity primary key,
 sender int not null references ambrel_game.players(id) on delete cascade,
 recipient int not null references ambrel_game.players(id) on delete cascade,
 body text not null check(length(body) between 1 and 500),
 posted timestamptz not null default now()
);
create index letters_sender on ambrel_game.letters(sender,id desc);
create index letters_recipient on ambrel_game.letters(recipient,id desc);
revoke all on all tables in schema ambrel_game from public,anon,authenticated;
alter table ambrel_game.players enable row level security;
alter table ambrel_game.contacts enable row level security;
alter table ambrel_game.letters enable row level security;
alter table ambrel_game.teams enable row level security;
alter table ambrel_game.offers enable row level security;

-- A version signal is the only published row. Never broadcast private records.
create table public.grid_pulse(id int primary key check(id=1),version bigint not null);
insert into public.grid_pulse values(1,0);
alter table public.grid_pulse enable row level security;
revoke all on public.grid_pulse from public,anon,authenticated;
grant select on public.grid_pulse to authenticated;
create policy read_pulse on public.grid_pulse for select to authenticated using(true);
alter publication supabase_realtime add table public.grid_pulse;

create function ambrel_game.play(cmd text, args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 me ambrel_game.players;
 grp ambrel_game.teams;
 offer ambrel_game.offers;
 target int:=(args->>'id')::int;
 qty int:=coalesce((args->>'qty')::int,0);
 price int:=(args->>'price')::int;
 today date:=(now() at time zone 'UTC')::date;
 generation int; need int; used int; bought int; net int; fee int; incident int;
 quote int; project_cost int; shared int:=0;
begin
 if actor is null then raise exception 'login'; end if;
 if cmd is null or args is null or jsonb_typeof(args)<>'object' then raise exception 'invalid';end if;
 -- Serialize writes across market, memberships and balances. Reads take no lock.
 if cmd<>'read' then perform 1 from public.grid_pulse where id=1 for update; end if;
 select * into me from ambrel_game.players where uid=actor;
 if me.id is null then
  if cmd='read' then return '{}'::jsonb;end if;
  if cmd<>'start' then raise exception 'company';end if;
  insert into ambrel_game.players(uid,company,logo,color,day) values(actor,btrim(args->>'name'),btrim(args->>'logo'),args->>'color',today) returning * into me;
 elsif cmd='start' then raise exception 'exists';
 end if;
 if me.day is distinct from today then me.day:=today;me.jobs:=0;me.daily_mwh:=0;me.claimed:=false;end if;
 select * into grp from ambrel_game.teams where id=me.team;
 quote:=greatest(8,least(45,28+round(5*sin(extract(epoch from now())/300))::int-(select coalesce(sum(o.qty),0)::int/100 from ambrel_game.offers o)));
 if cmd in ('start','read') then null;
 elsif cmd='brand' then
  me.company:=btrim(args->>'name');me.logo:=btrim(args->>'logo');me.color:=args->>'color';
 elsif cmd in ('wind','solar','hydro','cities','upgrade','research') then
  if cmd='wind' and me.wind<10 then fee:=2600;me.wind:=me.wind+1;
  elsif cmd='solar' and me.solar<10 then fee:=1800;me.solar:=me.solar+1;
  elsif cmd='hydro' and me.hydro<6 and me.tech>=1 then fee:=4800;me.hydro:=me.hydro+1;
  elsif cmd='cities' and me.cities<8 then fee:=3200;me.cities:=me.cities+1;
  elsif cmd='upgrade' and me.upgrade<5 and me.upgrade<=me.tech then fee:=1800*(me.upgrade+1);me.upgrade:=me.upgrade+1;
  elsif cmd='research' and me.tech<4 and me.xp>=me.tech*100 then fee:=2200*(me.tech+1);me.tech:=me.tech+1;
  else raise exception 'locked';end if;
  me.cash:=me.cash-fee;me.xp:=me.xp+15;
 elsif cmd='auto' then me.auto:=not me.auto;
 elsif cmd='repair' then
  if not me.damaged and me.weather=0 then raise exception 'invalid';end if;
  me.cash:=me.cash-least(250,me.cash);me.damaged:=false;me.weather:=0;
 elsif cmd='shift' then
  if me.played>clock_timestamp()-interval '3 seconds' then raise exception 'cooldown'; end if;
  me.played:=clock_timestamp();
  incident:=coalesce((args->>'weather')::int,0);
  if incident not between 0 and 4 then raise exception 'invalid';end if;
  if me.damaged then incident:=4;end if;
  generation:=floor((me.wind*(34+round(9*sin(me.turns*1.7)))+me.solar*(22+round(9*cos(me.turns)))+me.hydro*52)
    *(1+.10*me.upgrade)*(case incident when 1 then .62 when 2 then .32 when 3 then .48 when 4 then 0 else 1 end)
    *(case when incident between 1 and 3 and me.tech>=3 then 1.3 else 1 end))::int;
  need:=me.cities*(42+(me.turns%4)*4);
  if incident=3 then need:=need+me.cities*10;end if;
  if me.tech>=4 then need:=ceil(need*.9);end if;
  used:=least(need,generation);
  bought:=least(need-used,case when me.auto then me.energy else least(me.energy,greatest(0,qty)) end);
  if me.team is not null then
   if me.auto then shared:=least(need-used-bought,grp.pool,grp.support);end if;
   update ambrel_game.teams set pool=least(10000,pool-shared+project*4),news=me.company||' · '||(project*4-shared)||' MWh'
     where id=me.team and (shared>0 or project>0);
  end if;
  me.energy:=least(500+me.tech*250-(select coalesce(sum(o.qty),0) from ambrel_game.offers o where o.seller=me.id),me.energy-bought+generation-used);
  used:=used+bought+shared;
  net:=used*32-(need-used)*6-me.wind*85-me.solar*42-me.hydro*110-me.cities*55;
  me.cash:=greatest(0,me.cash+net);me.profit:=me.profit+net;
  me.served:=me.served+used;me.demand:=me.demand+need;me.green:=me.green+generation;
  me.xp:=me.xp+case when used=need then 35 else 10 end;
  me.turns:=me.turns+1;me.jobs:=me.jobs+1;me.daily_mwh:=me.daily_mwh+used;
  me.weather:=incident;me.damaged:=incident=4 or (incident=2 and me.tech<3);
  me.last:=jsonb_build_object('generation',generation,'need',need,'used',used,'reserve',bought,'shared',shared,'net',net);
 elsif cmd='reward' then
  if me.claimed or me.jobs<3 or me.daily_mwh<100 then raise exception 'locked';end if;
  me.claimed:=true;me.cash:=me.cash+1600;me.xp:=me.xp+50;
 elsif cmd='support' and me.team is not null then
  update ambrel_game.teams set support=qty,news=me.company||' · ≤ '||qty||' MWh' where id=me.team;
 elsif cmd='route' and me.team is not null then
  if qty not between 1 and 500 or qty>grp.pool then raise exception 'quantity';end if;
  update ambrel_game.players p set energy=p.energy+qty
   where p.id=target and p.id<>me.id and p.team=me.team and
    p.energy+qty+(select coalesce(sum(o.qty),0) from ambrel_game.offers o where o.seller=p.id)<=500+p.tech*250;
  if not found then raise exception 'limit';end if;
  update ambrel_game.teams set pool=pool-qty,news=me.company||' → #'||target||' · '||qty||' MWh' where id=me.team;
 elsif cmd in ('sell','import','export','donate','withdraw','invest') then
  if qty not between 1 and 500 then raise exception 'quantity';end if;
  if cmd='sell' then
   if (select count(*) from ambrel_game.offers where seller=me.id)>=6 then raise exception 'limit';end if;
   me.energy:=me.energy-qty;
   insert into ambrel_game.offers(seller,qty,price) values(me.id,qty,price);
  elsif cmd='import' then me.cash:=me.cash-qty*(quote+4);me.energy:=me.energy+qty;
  elsif cmd='export' then me.cash:=me.cash+qty*(quote-4);me.energy:=me.energy-qty;
  elsif me.team is null then raise exception 'team';
  elsif cmd='invest' then
   project_cost:=1000*(grp.project+1);
   if grp.project>=5 or grp.investment+qty>project_cost then raise exception 'limit';end if;
   me.cash:=me.cash-qty;
   update ambrel_game.teams set investment=(investment+qty)%project_cost,
    project=project+(investment+qty)/project_cost,news=me.company||' · +'||qty||' Cr' where id=me.team;
  else
   if cmd='withdraw' then qty:=-qty; end if;
   me.energy:=me.energy-qty;
   update ambrel_game.teams set pool=pool+qty,news=me.company||' · '||qty||' MWh' where id=me.team;
  end if;
 elsif cmd in ('buy','cancel') then
  select * into offer from ambrel_game.offers where id=target;
  if offer.id is null then raise exception 'sold';end if;
  if cmd='cancel' and offer.seller=me.id then null;
  elsif cmd='buy' and offer.seller<>me.id then
   me.cash:=me.cash-offer.qty*offer.price;
   update ambrel_game.players set cash=cash+offer.qty*offer.price where id=offer.seller;
  else raise exception 'invalid';end if;
  me.energy:=me.energy+offer.qty;
  delete from ambrel_game.offers where id=target;
 elsif cmd='team' and me.team is null then
  insert into ambrel_game.teams(title) values(btrim(args->>'name')) returning id into me.team;
 elsif cmd='join' and me.team is null then
  if not exists(select 1 from ambrel_game.players p join ambrel_game.contacts c on c.accepted and
   ((c.sender=p.id and c.recipient=me.id) or (c.recipient=p.id and c.sender=me.id)) where p.team=target)
   then raise exception 'friend';end if;
  me.team:=target;
 elsif cmd='leave' then me.team:=null;
 elsif cmd='friend' then
  if exists(select from ambrel_game.contacts where sender=target and recipient=me.id) then raise exception 'invalid';end if;
  insert into ambrel_game.contacts values(me.id,target,false);
 elsif cmd='accept' then
  update ambrel_game.contacts set accepted=true where sender=target and recipient=me.id;
 elsif cmd='remove' then
  delete from ambrel_game.contacts where (sender=target and recipient=me.id) or (recipient=target and sender=me.id);
 elsif cmd='message' then
  if not exists(select from ambrel_game.contacts where accepted and ((sender=target and recipient=me.id) or (recipient=target and sender=me.id))) then raise exception 'friend';end if;
  if me.sent>clock_timestamp()-interval '1 second' then raise exception 'cooldown';end if;
  me.sent:=clock_timestamp();
  insert into ambrel_game.letters(sender,recipient,body) values(me.id,target,btrim(args->>'body'));
 else raise exception 'invalid';end if;
 if me.cash<0 or me.energy<0 then raise exception 'funds';end if;
 if me.energy+(select coalesce(sum(o.qty),0) from ambrel_game.offers o where o.seller=me.id)>500+me.tech*250 then raise exception 'limit';end if;
 if cmd<>'read' then
  update ambrel_game.players set company=me.company,logo=me.logo,color=me.color,team=me.team,cash=me.cash,energy=me.energy,
   wind=me.wind,solar=me.solar,hydro=me.hydro,cities=me.cities,tech=me.tech,upgrade=me.upgrade,xp=me.xp,turns=me.turns,
   profit=me.profit,served=me.served,demand=me.demand,green=me.green,weather=me.weather,damaged=me.damaged,auto=me.auto,
   last=me.last,day=me.day,jobs=me.jobs,daily_mwh=me.daily_mwh,claimed=me.claimed,played=me.played,sent=me.sent where uid=actor;
  update public.grid_pulse set version=version+1 where id=1;
 end if;
 return jsonb_build_object(
   'me',to_jsonb(me)-'uid','quote',quote,
   'players',coalesce((select jsonb_agg(to_jsonb(p)) from (select id,company,color,logo,team,xp,profit,served,demand,green,turns from ambrel_game.players order by id) p),'[]'),
   'teams',coalesce((select jsonb_agg(case when g.id=me.team then to_jsonb(g) else jsonb_build_object('id',g.id,'title',g.title) end) from ambrel_game.teams g),'[]'),
   'partners',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'energy',a.energy,'load',a.last->'need','served',a.last->'used'))
                         from ambrel_game.players a where a.team=me.team),'[]'),
   'offers',coalesce((select jsonb_agg(to_jsonb(o)) from ambrel_game.offers o),'[]'),
   'contacts',coalesce((select jsonb_agg(to_jsonb(c)) from ambrel_game.contacts c where me.id in (c.sender,c.recipient)),'[]'),
   'messages',coalesce((select jsonb_agg(to_jsonb(m) order by m.id) from (select * from ambrel_game.letters where me.id in (sender,recipient) order by id desc limit 100) m),'[]')
 );
end $$;
revoke all on function ambrel_game.play(text,jsonb) from public,anon;
grant execute on function ambrel_game.play(text,jsonb) to authenticated;
create function public.ambrel_play(cmd text,args jsonb default '{}') returns jsonb
language sql security invoker set search_path='' as $$select ambrel_game.play(cmd,args)$$;
revoke all on function public.ambrel_play(text,jsonb) from public,anon;
grant execute on function public.ambrel_play(text,jsonb) to authenticated;
