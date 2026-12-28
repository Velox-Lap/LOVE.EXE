-- Keep the database question catalog aligned with the typed client-side question bank.
update public.questions as q
set answer_type = v.answer_type,
    options = v.options::jsonb
from (values
('10000000-0000-4000-8000-000000000003','single_choice','["Morning","Night","It depends"]'),
('10000000-0000-4000-8000-000000000008','single_choice','["Sweet","Salty","Sour","Spicy"]'),
('10000000-0000-4000-8000-000000000013','single_choice','["Cat","Dog","Bird","Rabbit","Other"]'),
('10000000-0000-4000-8000-000000000019','multi_choice','["Comedy","Mystery","Fantasy","Action","Documentary","Romance","Sci-fi"]'),
('10000000-0000-4000-8000-000000000020','single_choice','["Pop","Rock","Hip-hop","Jazz","Classical","Electronic","Indie","Other"]'),
('10000000-0000-4000-8000-000000000022','single_choice','["Happy","Open-ended","Surprising"]'),
('10000000-0000-4000-8000-000000000147','scale','["1","5"]'),
('10000000-0000-4000-8000-000000000038','single_choice','["Independently","In a team","A mix of both"]'),
('10000000-0000-4000-8000-000000000037','single_choice','["Logic","Intuition","Both equally"]'),
('10000000-0000-4000-8000-000000000149','ranking','["Creativity","Reliability","Curiosity"]'),
('10000000-0000-4000-8000-000000000071','ranking','["Good food","Good company","Free time"]'),
('10000000-0000-4000-8000-000000000072','single_choice','["Messages","Phone calls","Face-to-face"]'),
('10000000-0000-4000-8000-000000000077','single_choice','["Noodles","Rice dishes","Bread","Something else"]'),
('10000000-0000-4000-8000-000000000076','single_choice','["Cake","Ice cream","Pastries","Fruit dessert","Other"]'),
('10000000-0000-4000-8000-000000000103','multi_choice','["Comedy","Mystery","Fantasy","Action","Documentary"]'),
('10000000-0000-4000-8000-000000000110','single_choice','["Short episodes","Long films","No preference"]'),
('10000000-0000-4000-8000-000000000108','single_choice','["Concert","Film premiere"]'),
('10000000-0000-4000-8000-000000000124','single_choice','["Mobile app","Video game"]'),
('10000000-0000-4000-8000-000000000118','single_choice','["User interface","Backend","Both"]'),
('10000000-0000-4000-8000-000000000131','single_choice','["Indoors","Outdoors","A mix"]'),
('10000000-0000-4000-8000-000000000132','single_choice','["Mountains","Beaches","Forests","Cities"]'),
('10000000-0000-4000-8000-000000000138','single_choice','["Minimalist","Decorated","A balance"]'),
('10000000-0000-4000-8000-000000000151','multi_choice','["Direct and concise","Detailed explanation","Written notes","A conversation"]'),
('10000000-0000-4000-8000-000000000163','single_choice','["Publish a book","Launch an app","Direct a film"]'),
('10000000-0000-4000-8000-000000000171','single_choice','["Discover something new","Improve something existing"]'),
('10000000-0000-4000-8000-000000000194','single_choice','["A new island","A new planet"]')
) as v(id, answer_type, options)
where q.id = v.id::uuid;
