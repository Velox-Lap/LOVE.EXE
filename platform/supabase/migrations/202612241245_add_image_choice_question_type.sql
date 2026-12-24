alter table public.questions drop constraint if exists questions_answer_type_check;
alter table public.questions add constraint questions_answer_type_check
check (answer_type = any (array['text','single_choice','multi_choice','image_choice','scale','ranking']::text[]));
update public.questions
set answer_type='image_choice',
    options='["🏔️ Mountains","🏖️ Beaches","🌲 Forests","🌆 Cities"]'::jsonb
where prompt='Do you prefer mountains, beaches, forests or cities for a holiday?';
