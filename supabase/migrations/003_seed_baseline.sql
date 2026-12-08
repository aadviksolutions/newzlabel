-- ==============================================================================
-- NEWZ LABEL — Baseline Configuration Seed
-- Seeds RBAC roles, permissions, categories, Chhattisgarh local cities,
-- navigation menus, homepage section layout, static policy pages, and
-- authorized public RSS feeds. ZERO hardcoded dummy news articles.
-- ==============================================================================

-- 1. Roles
INSERT INTO roles (slug, name, description, is_system) VALUES
  ('super_admin', 'Super Admin', 'Complete platform control, user/role permissions, automation & system settings', TRUE),
  ('admin', 'Admin', 'Manage news, categories, approvals, publishing and homepage curation', TRUE),
  ('editor', 'Editor', 'Review, edit, translate and optionally approve/publish editorial articles', TRUE),
  ('reporter', 'Reporter', 'Create news drafts, submit stories for editorial review, upload authorized media', TRUE),
  ('translator', 'Translator', 'Manage Hindi and English bilingual translations and submit for review', TRUE),
  ('seo_manager', 'SEO Manager', 'Manage SEO metadata, slugs, sitemaps, schema and Google Discover optimization', TRUE),
  ('ad_manager', 'Ad Manager', 'Manage advertisement placements, campaigns, schedules and ad analytics', TRUE),
  ('reader', 'Reader', 'Registered reader for bookmarks, comments and newsletter preferences', TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 2. Granular Permissions
INSERT INTO permissions (key, module, description) VALUES
  ('dashboard.view', 'dashboard', 'View editorial dashboard and statistics'),
  ('news.view', 'news', 'View all news articles in editorial panel'),
  ('news.create', 'news', 'Create news articles and drafts'),
  ('news.edit_own', 'news', 'Edit own submitted news drafts'),
  ('news.edit_all', 'news', 'Edit any news article before or after publishing'),
  ('news.approve', 'news', 'Approve pending news items'),
  ('news.publish', 'news', 'Publish and schedule news articles'),
  ('news.delete', 'news', 'Delete news articles'),
  ('pending.view', 'pending', 'View automated news approval queue'),
  ('pending.review', 'pending', 'Approve, reject or edit queued items'),
  ('categories.manage', 'categories', 'Create, edit, reorder and delete categories & subcategories'),
  ('sources.manage', 'sources', 'Add, edit, test and toggle automated news sources'),
  ('automation.manage', 'automation', 'Configure hourly ingestion, cron & AI settings'),
  ('translations.manage', 'translations', 'Edit and publish bilingual Hindi/English translations'),
  ('media.manage', 'media', 'Upload, import and manage images and videos'),
  ('authors.manage', 'authors', 'Manage editorial desk and journalist profiles'),
  ('users.manage', 'users', 'Manage users, roles and RBAC permissions'),
  ('comments.manage', 'comments', 'Moderate reader comments'),
  ('homepage.manage', 'homepage', 'Reorder homepage sections and curate featured/lead stories'),
  ('ads.manage', 'ads', 'Manage advertisement placements and campaigns'),
  ('seo.manage', 'seo', 'Manage SEO metadata, verification codes and sitemaps'),
  ('menus.manage', 'menus', 'Manage navigation menus and mega-menus'),
  ('settings.manage', 'settings', 'Manage general settings, social links and static pages'),
  ('analytics.view', 'analytics', 'View traffic, engagement and ad analytics'),
  ('logs.view', 'logs', 'View administrative activity audit logs')
ON CONFLICT (key) DO NOTHING;

-- Assign all permissions to super_admin
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.slug = 'super_admin'
ON CONFLICT DO NOTHING;

-- Admin permissions (all except users.manage & automation.manage system secrets)
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.slug = 'admin' AND p.key NOT IN ('users.manage')
ON CONFLICT DO NOTHING;

-- Editor permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.slug = 'editor' AND p.key IN (
  'dashboard.view', 'news.view', 'news.create', 'news.edit_all', 'news.approve',
  'news.publish', 'pending.view', 'pending.review', 'translations.manage', 'media.manage', 'comments.manage'
)
ON CONFLICT DO NOTHING;

-- Reporter permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.slug = 'reporter' AND p.key IN ('dashboard.view', 'news.view', 'news.create', 'news.edit_own', 'media.manage')
ON CONFLICT DO NOTHING;

-- Translator permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.slug = 'translator' AND p.key IN ('dashboard.view', 'news.view', 'pending.view', 'translations.manage')
ON CONFLICT DO NOTHING;

-- SEO Manager permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.slug = 'seo_manager' AND p.key IN ('dashboard.view', 'news.view', 'seo.manage', 'categories.manage', 'analytics.view')
ON CONFLICT DO NOTHING;

-- Ad Manager permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.slug = 'ad_manager' AND p.key IN ('dashboard.view', 'ads.manage', 'analytics.view')
ON CONFLICT DO NOTHING;

-- 3. Default Editorial Desk Author
INSERT INTO authors (name_en, name_hi, slug, designation_en, designation_hi, bio_en, bio_hi, email)
VALUES (
  'NEWZ LABEL Editorial Desk',
  'न्यूज़ लेबल संपादकीय डेस्क',
  'newz-label-editorial-desk',
  'National Newsroom',
  'राष्ट्रीय न्यूज़ डेस्क',
  'Verified editorial reporting, bilingual news verification, and real-time updates from the NEWZ LABEL national newsroom.',
  'न्यूज़ लेबल राष्ट्रीय न्यूज़ रूम से सत्यापित संपादकीय रिपोर्टिंग, द्विभाषी समाचार और त्वरित अपडेट।',
  'editorial@newzlabel.com'
)
ON CONFLICT (slug) DO NOTHING;

-- 4. Top-Level Categories
INSERT INTO categories (name_en, name_hi, slug, category_type, display_order, show_in_nav, is_mega_menu, description_en, description_hi) VALUES
  ('Latest News', 'ताज़ा खबरें', 'latest', 'format', 1, TRUE, FALSE, 'Breaking and latest news updates across India and the world.', 'भारत और दुनिया भर की ताज़ा और ब्रेकिंग खबरें।'),
  ('India', 'भारत', 'india', 'geographical', 2, TRUE, TRUE, 'National news, central government, parliament, Supreme Court, elections and policy.', 'राष्ट्रीय समाचार, केंद्र सरकार, संसद, सुप्रीम कोर्ट, चुनाव और नीति।'),
  ('World', 'दुनिया', 'world', 'geographical', 3, TRUE, TRUE, 'Global headlines, international relations, Asia, Europe, Americas and world economy.', 'अंतरराष्ट्रीय सुर्खियां, वैश्विक अर्थव्यवस्था और विश्व राजनीति।'),
  ('Politics', 'राजनीति', 'politics', 'topic', 4, TRUE, FALSE, 'Political developments, elections, political parties and legislative coverage.', 'राजनीतिक घटनाक्रम, चुनाव, राजनीतिक दल और विधायी खबरें।'),
  ('Business', 'बिज़नेस', 'business', 'topic', 5, TRUE, TRUE, 'Corporate news, markets, startups, industry and trade updates.', 'कॉर्पोरेट जगत, बाज़ार, स्टार्टअप और व्यापार की खबरें।'),
  ('Economy', 'अर्थव्यवस्था', 'economy', 'topic', 6, TRUE, FALSE, 'Macroeconomy, RBI, banking, fiscal policy, inflation and budget analysis.', 'अर्थव्यवस्था, आरबीआई, बैंकिंग, बजट और नीति विश्लेषण।'),
  ('Technology', 'टेक्नोलॉजी', 'technology', 'topic', 7, TRUE, TRUE, 'Artificial Intelligence, software, telecom, cybersecurity and gadgets.', 'आर्टिफिशियल इंटेलिजेंस, गैजेट्स, साइबर सुरक्षा और तकनीक।'),
  ('Startups', 'स्टार्टअप्स', 'startups', 'topic', 8, TRUE, FALSE, 'Indian and global startup ecosystem, funding, founders and innovation.', 'स्टार्टअप इकोसिस्टम, फंडिंग, संस्थापक और नवाचार।'),
  ('Sports', 'खेल', 'sports', 'topic', 9, TRUE, TRUE, 'Cricket, football, hockey, Olympics and national championships.', 'क्रिकेट, फुटबॉल, हॉकी, ओलंपिक और खेल अपडेट।'),
  ('Entertainment', 'मनोरंजन', 'entertainment', 'topic', 10, TRUE, TRUE, 'Cinema, Bollywood, Hollywood, OTT, television and music coverage.', 'सिनेमा, बॉलीवुड, हॉलीवुड, ओटीटी, टीवी और संगीत जगत।'),
  ('Bollywood', 'बॉलीवुड', 'bollywood', 'topic', 11, TRUE, FALSE, 'Hindi cinema releases, box office, interviews and film industry news.', 'बॉलीवुड फिल्में, बॉक्स ऑफिस और फिल्म उद्योग की खबरें।'),
  ('Hollywood', 'हॉलीवुड', 'hollywood', 'topic', 12, TRUE, FALSE, 'International cinema, awards, streaming premieres and global entertainment.', 'हॉलीवुड फिल्में, अवॉर्ड्स और ग्लोबल एंटरटेनमेंट।'),
  ('Lifestyle', 'लाइफस्टाइल', 'lifestyle', 'topic', 13, TRUE, TRUE, 'Culture, fashion, food, wellness and modern living.', 'संस्कृति, फैशन, खानपान और आधुनिक जीवनशैली।'),
  ('Health', 'स्वास्थ्य', 'health', 'topic', 14, TRUE, FALSE, 'Public health, medical research, healthcare policy and fitness.', 'स्वास्थ्य, चिकित्सा अनुसंधान, स्वास्थ्य नीति और फिटनेस।'),
  ('Education', 'शिक्षा', 'education', 'topic', 15, TRUE, TRUE, 'Schools, universities, board exams, results and admissions.', 'स्कूल, विश्वविद्यालय, परीक्षा, परिणाम और प्रवेश अपडेट।'),
  ('Jobs & Careers', 'नौकरियां और करियर', 'jobs-careers', 'topic', 16, TRUE, FALSE, 'Government recruitment, UPSC, SSC, state PSC and private sector careers.', 'सरकारी भर्तियां, परीक्षा परिणाम और करियर अवसर।'),
  ('Science', 'विज्ञान', 'science', 'topic', 17, TRUE, FALSE, 'Space exploration, ISRO, research breakthroughs and scientific discoveries.', 'अंतरिक्ष, इसरो, वैज्ञानिक शोध और नई खोजें।'),
  ('Automobile', 'ऑटोमोबाइल', 'automobile', 'topic', 18, TRUE, FALSE, 'Cars, bikes, EVs, mobility policy and road transport.', 'कार, बाइक, इलेक्ट्रिक वाहन और ऑटो सेक्टर अपडेट।'),
  ('Crime', 'अपराध', 'crime', 'topic', 19, TRUE, FALSE, 'Law enforcement, court trials, cybercrime and legal investigations.', 'कानून व्यवस्था, जांच, साइबर अपराध और न्यायालय।'),
  ('Weather', 'मौसम', 'weather', 'topic', 20, TRUE, FALSE, 'IMD forecasts, monsoon updates, heatwaves and regional weather alerts.', 'मौसम विभाग पूर्वानुमान, मानसून और क्षेत्रीय अलर्ट।'),
  ('Environment', 'पर्यावरण', 'environment', 'topic', 21, TRUE, FALSE, 'Climate change, conservation, clean energy and sustainability.', 'जलवायु परिवर्तन, संरक्षण, स्वच्छ ऊर्जा और पर्यावरण।'),
  ('Agriculture', 'कृषि', 'agriculture', 'topic', 22, TRUE, FALSE, 'Farming, MSP, agritech, rural economy and monsoon crops.', 'खेती-किसानी, एमएसपी, एग्रीटेक और ग्रामीण अर्थव्यवस्था।'),
  ('Religion & Spirituality', 'धर्म और आध्यात्म', 'religion-spirituality', 'topic', 23, TRUE, FALSE, 'Festivals, traditions, heritage sites and spiritual discourse.', 'पर्व-त्योहार, परंपराएं, तीर्थ स्थल और आध्यात्मिक चर्चा।'),
  ('Travel', 'यात्रा', 'travel', 'topic', 24, TRUE, FALSE, 'Destinations, tourism policy, heritage trails and travel advisories.', 'पर्यटन स्थल, यात्रा गाइड और हेरिटेज डेस्टिनेशन।'),
  ('Chhattisgarh', 'छत्तीसगढ़', 'chhattisgarh', 'state', 25, TRUE, TRUE, 'Dedicated Chhattisgarh state, district and city journalism across Raipur, Bilaspur, Durg, Bhilai and beyond.', 'छत्तीसगढ़ राज्य, जिलों और रायपुर, बिलासपुर, दुर्ग, भिलाई सहित शहरों की प्रमुख खबरें।'),
  ('Trending', 'ट्रेंडिंग', 'trending', 'format', 26, TRUE, FALSE, 'Most read and widely discussed stories across NEWZ LABEL.', 'सबसे ज्यादा पढ़ी जाने वाली और चर्चित खबरें।'),
  ('Opinion', 'विचार', 'opinion', 'format', 27, TRUE, FALSE, 'Editorial columns, policy viewpoints and expert commentary.', 'संपादकीय लेख, नीति दृष्टिकोण और विशेषज्ञ टिप्पणी।'),
  ('Explainers', 'एक्सप्लेनर्स', 'explainers', 'format', 28, TRUE, FALSE, 'Clear, factual breakdowns of complex national and global developments.', 'जटिल राष्ट्रीय और वैश्विक मुद्दों का सरल, तथ्यात्मक विश्लेषण।'),
  ('Fact Check', 'फैक्ट चेक', 'fact-check', 'format', 29, TRUE, FALSE, 'Verification of viral claims, misinformation and public statements.', 'वायरल दावों और भ्रामक सूचनाओं की तथ्य-जांच।'),
  ('Photo Gallery', 'फोटो गैलरी', 'photo-gallery', 'format', 30, TRUE, FALSE, 'Curated visual journalism and photo essays.', 'फोटो पत्रकारिता और विशेष फोटो स्टोरीज़।'),
  ('Videos', 'वीडियो', 'videos', 'format', 31, TRUE, FALSE, 'Video reports, explainers and ground dispatches.', 'वीडियो रिपोर्ट, एक्सप्लेनर और ग्राउंड रिपोर्ट।'),
  ('Special Reports', 'विशेष रिपोर्ट', 'special-reports', 'format', 32, TRUE, FALSE, 'In-depth investigative journalism and long-form special coverage.', 'गहन खोजी पत्रकारिता और विशेष रिपोर्ट।'),
  ('National News', 'राष्ट्रीय समाचार', 'national-news', 'geographical', 33, FALSE, FALSE, 'National scope coverage across all Indian states and union territories.', 'संपूर्ण भारत से राष्ट्रीय स्तर की खबरें।'),
  ('International News', 'अंतरराष्ट्रीय समाचार', 'international-news', 'geographical', 34, FALSE, FALSE, 'Global and diplomatic developments.', 'वैश्विक और कूटनीतिक घटनाक्रम।'),
  ('State News', 'राज्य समाचार', 'state-news', 'geographical', 35, FALSE, FALSE, 'State-level news across India.', 'देश के विभिन्न राज्यों की खबरें।'),
  ('City News', 'शहर समाचार', 'city-news', 'geographical', 36, FALSE, FALSE, 'Civic and urban affairs from Indian cities.', 'भारत के प्रमुख शहरों की खबरें।'),
  ('District News', 'जिला समाचार', 'district-news', 'geographical', 37, FALSE, FALSE, 'District administration and local governance updates.', 'जिला प्रशासन और क्षेत्रीय विकास की खबरें।'),
  ('Local News', 'स्थानीय समाचार', 'local-news', 'geographical', 38, FALSE, FALSE, 'Hyperlocal reporting and community stories.', 'स्थानीय और सामुदायिक खबरें।')
ON CONFLICT (slug) DO NOTHING;

-- 5. Hierarchical Subcategories (including India, World, Business, Tech, Sports, Entertainment, Education, Chhattisgarh Cities)
INSERT INTO subcategories (category_id, name_en, name_hi, slug, display_order)
SELECT c.id, s.name_en, s.name_hi, s.slug, s.ord
FROM categories c
JOIN (VALUES
  ('india', 'Central Government', 'केंद्र सरकार', 'central-government', 1),
  ('india', 'Parliament', 'संसद', 'parliament', 2),
  ('india', 'Supreme Court', 'सुप्रीम कोर्ट', 'supreme-court', 3),
  ('india', 'State Government', 'राज्य सरकार', 'state-government', 4),
  ('india', 'Elections', 'चुनाव', 'elections', 5),
  ('india', 'Political Parties', 'राजनीतिक दल', 'political-parties', 6),
  ('india', 'Public Policy', 'लोक नीति', 'public-policy', 7),
  ('india', 'Defence', 'रक्षा', 'defence', 8),
  ('india', 'Internal Security', 'आंतरिक सुरक्षा', 'internal-security', 9),
  ('world', 'Asia', 'एशिया', 'asia', 1),
  ('world', 'Europe', 'यूरोप', 'europe', 2),
  ('world', 'America', 'अमेरिका', 'america', 3),
  ('world', 'Middle East', 'मध्य पूर्व', 'middle-east', 4),
  ('world', 'Africa', 'अफ्रीका', 'africa', 5),
  ('world', 'International Relations', 'अंतरराष्ट्रीय संबंध', 'international-relations', 6),
  ('world', 'Global Economy', 'वैश्विक अर्थव्यवस्था', 'global-economy', 7),
  ('world', 'World Politics', 'विश्व राजनीति', 'world-politics', 8),
  ('business', 'Stock Market', 'शेयर बाज़ार', 'stock-market', 1),
  ('business', 'Banking', 'बैंकिंग', 'banking', 2),
  ('business', 'Real Estate', 'रियल एस्टेट', 'real-estate', 3),
  ('technology', 'AI', 'एआई', 'ai', 1),
  ('sports', 'Cricket', 'क्रिकेट', 'cricket', 1),
  ('sports', 'Football', 'फुटबॉल', 'football', 2),
  ('sports', 'Hockey', 'हॉकी', 'hockey', 3),
  ('sports', 'Olympics', 'ओलंपिक', 'olympics', 4),
  ('entertainment', 'Cinema', 'सिनेमा', 'cinema', 1),
  ('entertainment', 'Television', 'टेलीविज़न', 'television', 2),
  ('entertainment', 'OTT', 'ओटीटी', 'ott', 3),
  ('entertainment', 'Music', 'संगीत', 'music', 4),
  ('education', 'Examination', 'परीक्षा', 'examination', 1),
  ('education', 'Results', 'परिणाम', 'results', 2),
  ('jobs-careers', 'Government Jobs', 'सरकारी नौकरियां', 'government-jobs', 1),
  ('jobs-careers', 'Private Jobs', 'निजी क्षेत्र की नौकरियां', 'private-jobs', 2),
  ('lifestyle', 'Fashion', 'फैशन', 'fashion', 1),
  ('lifestyle', 'Food', 'खानपान', 'food', 2),
  ('environment', 'Climate', 'जलवायु', 'climate', 1),
  ('crime', 'Legal Affairs', 'कानूनी मामले', 'legal-affairs', 1),
  ('opinion', 'Editorial', 'संपादकीय', 'editorial', 1),
  ('opinion', 'Interviews', 'साक्षात्कार', 'interviews', 2),
  ('trending', 'Viral News', 'वायरल न्यूज़', 'viral-news', 1),
  ('photo-gallery', 'Photo Stories', 'फोटो स्टोरीज़', 'photo-stories', 1),
  ('chhattisgarh', 'Raipur', 'रायपुर', 'raipur', 1),
  ('chhattisgarh', 'Bilaspur', 'बिलासपुर', 'bilaspur', 2),
  ('chhattisgarh', 'Durg', 'दुर्ग', 'durg', 3),
  ('chhattisgarh', 'Bhilai', 'भिलाई', 'bhilai', 4),
  ('chhattisgarh', 'Korba', 'कोरबा', 'korba', 5),
  ('chhattisgarh', 'Raigarh', 'रायगढ़', 'raigarh', 6),
  ('chhattisgarh', 'Jagdalpur', 'जगदलपुर', 'jagdalpur', 7),
  ('chhattisgarh', 'Ambikapur', 'अंबिकापुर', 'ambikapur', 8),
  ('chhattisgarh', 'Rajnandgaon', 'राजनांदगांव', 'rajnandgaon', 9)
) AS s(cat_slug, name_en, name_hi, slug, ord)
ON c.slug = s.cat_slug
ON CONFLICT (slug) DO NOTHING;

-- 6. Homepage Sections Order & Configuration
INSERT INTO homepage_sections (section_key, title_en, title_hi, section_type, category_id, layout_variant, max_items, display_order, is_enabled)
SELECT v.section_key, v.title_en, v.title_hi, v.section_type, c.id, v.layout_variant, v.max_items, v.display_order, TRUE
FROM (VALUES
  ('breaking', 'Breaking News', 'ब्रेकिंग न्यूज़', 'breaking', NULL, 'ticker', 10, 1),
  ('lead', 'Lead Stories', 'प्रमुख खबरें', 'lead', NULL, 'hero_grid', 4, 2),
  ('latest', 'Latest News', 'ताज़ा खबरें', 'latest', 'latest', 'feed', 8, 3),
  ('india', 'National News', 'भारत', 'category', 'india', 'grid_4', 6, 4),
  ('local_chhattisgarh', 'Chhattisgarh & Cities', 'छत्तीसगढ़ विशेष', 'local_chhattisgarh', 'chhattisgarh', 'chhattisgarh_hub', 6, 5),
  ('politics', 'Politics & Government', 'राजनीति और सरकार', 'category', 'politics', 'editorial_split', 5, 6),
  ('world', 'International News', 'दुनिया', 'category', 'world', 'grid_4', 4, 7),
  ('business', 'Business & Economy', 'बिज़नेस और अर्थव्यवस्था', 'category', 'business', 'grid_4', 4, 8),
  ('technology', 'Technology & Science', 'टेक्नोलॉजी और विज्ञान', 'category', 'technology', 'grid_4', 4, 9),
  ('sports', 'Sports', 'खेल', 'category', 'sports', 'grid_4', 4, 10),
  ('entertainment', 'Entertainment', 'मनोरंजन', 'category', 'entertainment', 'grid_4', 4, 11),
  ('education', 'Education & Careers', 'शिक्षा और करियर', 'category', 'education', 'list_cards', 4, 12),
  ('videos', 'Videos & Visual Stories', 'वीडियो और फोटो स्टोरीज़', 'videos', 'videos', 'media_strip', 4, 13),
  ('trending', 'Trending Now', 'ट्रेंडिंग', 'trending', 'trending', 'ranked_list', 5, 14),
  ('special_reports', 'Special Reports & Explainers', 'विशेष रिपोर्ट और एक्सप्लेनर्स', 'special_reports', 'special-reports', 'feature_dark', 4, 15)
) AS v(section_key, title_en, title_hi, section_type, cat_slug, layout_variant, max_items, display_order)
LEFT JOIN categories c ON c.slug = v.cat_slug
ON CONFLICT (section_key) DO NOTHING;

-- 7. Static Editorial & Legal Pages
INSERT INTO static_pages (slug, title_en, title_hi, content_en, content_hi, seo_title_en, seo_title_hi, seo_description_en, seo_description_hi) VALUES
  (
    'about-us',
    'About NEWZ LABEL',
    'न्यूज़ लेबल के बारे में',
    '<h2>Independent Bilingual Journalism for India</h2><p><strong>NEWZ LABEL</strong> is a national digital news platform committed to accurate, timely, and verified reporting in both English and Hindi. From Parliament and Supreme Court proceedings to dedicated grassroots reporting across Chhattisgarh and regional Indian cities, our newsroom delivers clarity without sensationalism.</p><h3>Editorial Standards</h3><p>Every story published on NEWZ LABEL undergoes editorial verification, source attribution, and language review before publication.</p>',
    '<h2>भारत के लिए स्वतंत्र द्विभाषी पत्रकारिता</h2><p><strong>न्यूज़ लेबल</strong> अंग्रेजी और हिंदी में सटीक, समयबद्ध और सत्यापित रिपोर्टिंग के लिए समर्पित एक राष्ट्रीय डिजिटल समाचार मंच है। संसद और सुप्रीम कोर्ट से लेकर छत्तीसगढ़ और भारत के प्रमुख शहरों तक, हमारा न्यूज़ रूम बिना सनसनी के स्पष्ट पत्रकारिता प्रस्तुत करता है।</p>',
    'About Us | NEWZ LABEL',
    'हमारे बारे में | न्यूज़ लेबल',
    'Learn about NEWZ LABEL, our bilingual national newsroom, editorial mission and regional coverage across India.',
    'न्यूज़ लेबल, हमारे द्विभाषी राष्ट्रीय न्यूज़ रूम और संपादकीय मिशन के बारे में जानें।'
  ),
  (
    'contact-us',
    'Contact Us',
    'संपर्क करें',
    '<h2>Reach the NEWZ LABEL Newsroom</h2><p>For news tips, press releases, corrections, partnerships, or advertising inquiries, contact our editorial desk via the contact form below or email <strong>editorial@newzlabel.com</strong>.</p><p><strong>Regional Desk (Chhattisgarh):</strong> Raipur, Chhattisgarh, India.</p>',
    '<h2>न्यूज़ लेबल संपादकीय डेस्क से संपर्क करें</h2><p>समाचार सुझाव, प्रेस विज्ञप्ति, सुधार अनुरोध या विज्ञापन पूछताछ के लिए नीचे दिए गए संपर्क फ़ॉर्म का उपयोग करें या <strong>editorial@newzlabel.com</strong> पर ईमेल करें।</p>',
    'Contact Us | NEWZ LABEL',
    'संपर्क करें | न्यूज़ लेबल',
    'Contact the NEWZ LABEL editorial team, regional desk or advertising department.',
    'न्यूज़ लेबल संपादकीय टीम और विज्ञापन विभाग से संपर्क करें।'
  ),
  (
    'editorial-policy',
    'Editorial Policy',
    'संपादकीय नीति',
    '<h2>Editorial Independence & Verification</h2><p>NEWZ LABEL follows strict journalistic verification standards. Automated news discovery tools assist our editors in monitoring public RSS and agency feeds, but <strong>no discovered story is ever automatically published</strong>. Every article requires human editorial approval, attribution, and copyright compliance.</p>',
    '<h2>संपादकीय स्वतंत्रता और सत्यापन</h2><p>न्यूज़ लेबल कठोर पत्रकारिता सत्यापन मानकों का पालन करता है। स्वचालित समाचार खोज प्रणाली केवल संपादकीय समीक्षा कतार तक जानकारी लाती है; <strong>किसी भी समाचार को बिना संपादकीय स्वीकृति के स्वतः प्रकाशित नहीं किया जाता</strong>।</p>',
    'Editorial Policy | NEWZ LABEL',
    'संपादकीय नीति | न्यूज़ लेबल',
    'Read NEWZ LABEL editorial standards, source attribution and verification workflow.',
    'न्यूज़ लेबल की संपादकीय नीति और सत्यापन प्रक्रिया पढ़ें।'
  ),
  (
    'corrections-policy',
    'Corrections Policy',
    'सुधार नीति',
    '<h2>Accountability & Rapid Corrections</h2><p>When factual errors occur, NEWZ LABEL updates the article promptly, appends a clear correction notice with timestamp, and maintains internal revision records. Readers may report inaccuracies at <strong>corrections@newzlabel.com</strong>.</p>',
    '<h2>जवाबदेही और त्वरित सुधार</h2><p>तथ्यात्मक त्रुटि पाए जाने पर न्यूज़ लेबल समय चिह्न के साथ स्पष्ट सुधार सूचना जोड़ता है और संशोधन इतिहास सुरक्षित रखता है।</p>',
    'Corrections Policy | NEWZ LABEL',
    'सुधार नीति | न्यूज़ लेबल',
    'How NEWZ LABEL handles factual updates, clarifications and editorial corrections.',
    'न्यूज़ लेबल द्वारा तथ्यात्मक सुधार और स्पष्टीकरण की प्रक्रिया।'
  ),
  (
    'privacy-policy',
    'Privacy Policy',
    'गोपनीयता नीति',
    '<h2>Reader Privacy & Data Protection</h2><p>NEWZ LABEL collects only essential information required for account authentication, saved bookmarks, newsletter subscriptions, and aggregated anonymized traffic metrics. We do not sell reader data to third parties.</p>',
    '<h2>पाठक गोपनीयता और डेटा सुरक्षा</h2><p>न्यूज़ लेबल केवल खाता प्रमाणीकरण, बुकमार्क, न्यूज़लेटर और समग्र विश्लेषिकी के लिए आवश्यक न्यूनतम जानकारी एकत्र करता है।</p>',
    'Privacy Policy | NEWZ LABEL',
    'गोपनीयता नीति | न्यूज़ लेबल',
    'NEWZ LABEL privacy policy covering reader data, cookies, bookmarks and newsletter subscriptions.',
    'न्यूज़ लेबल की गोपनीयता नीति।'
  ),
  (
    'terms-and-conditions',
    'Terms & Conditions',
    'नियम और शर्तें',
    '<h2>Terms of Service</h2><p>Access to NEWZ LABEL content is provided for personal, non-commercial reading. Third-party external source links remain the property of their respective publishers and are linked with attribution.</p>',
    '<h2>सेवा की शर्तें</h2><p>न्यूज़ लेबल सामग्री का उपयोग व्यक्तिगत और गैर-व्यावसायिक पठन के लिए है। बाहरी स्रोतों के लिंक उनके मूल प्रकाशकों के अधीन हैं।</p>',
    'Terms & Conditions | NEWZ LABEL',
    'नियम और शर्तें | न्यूज़ लेबल',
    'Terms and conditions governing use of NEWZ LABEL website and services.',
    'न्यूज़ लेबल वेबसाइट के उपयोग की नियम और शर्तें।'
  ),
  (
    'disclaimer',
    'Disclaimer',
    'अस्वीकरण',
    '<h2>Editorial & External Link Disclaimer</h2><p>Views expressed in signed Opinion and Editorial columns belong solely to their respective authors. Market, weather, and exam updates are compiled from official releases for informational purposes; readers should verify official government notifications where applicable.</p>',
    '<h2>संपादकीय एवं बाहरी लिंक अस्वीकरण</h2><p>विचार और संपादकीय लेखों में व्यक्त मत लेखकों के अपने हैं। परीक्षा, मौसम और बाज़ार संबंधी जानकारी आधिकारिक स्रोतों से संकलित है।</p>',
    'Disclaimer | NEWZ LABEL',
    'अस्वीकरण | न्यूज़ लेबल',
    'Editorial, external link, and informational disclaimer for NEWZ LABEL.',
    'न्यूज़ लेबल का संपादकीय अस्वीकरण।'
  ),
  (
    'advertise-with-us',
    'Advertise With Us',
    'विज्ञापन दें',
    '<h2>Partner With NEWZ LABEL</h2><p>NEWZ LABEL offers structured bilingual sponsorship and banner placements across national news, business, technology, sports, and Chhattisgarh regional verticals. Contact <strong>ads@newzlabel.com</strong> for campaign schedules and rate cards.</p>',
    '<h2>न्यूज़ लेबल के साथ विज्ञापन करें</h2><p>राष्ट्रीय समाचार, बिज़नेस, टेक्नोलॉजी, खेल और छत्तीसगढ़ क्षेत्रीय अनुभागों में विज्ञापन अभियान के लिए <strong>ads@newzlabel.com</strong> पर संपर्क करें।</p>',
    'Advertise With Us | NEWZ LABEL',
    'हमारे साथ विज्ञापन करें | न्यूज़ लेबल',
    'Display advertising, regional sponsorships and digital campaign opportunities on NEWZ LABEL.',
    'न्यूज़ लेबल पर डिजिटल विज्ञापन अवसर।'
  ),
  (
    'careers',
    'Careers at NEWZ LABEL',
    'करियर',
    '<h2>Join Our Newsroom</h2><p>We welcome applications from bilingual reporters, copy editors, Hindi-English translators, fact-checkers, and video journalists across Delhi NCR, Raipur, and Indian regional bureaus. Write to <strong>careers@newzlabel.com</strong>.</p>',
    '<h2>हमारे न्यूज़ रूम से जुड़ें</h2><p>हम द्विभाषी पत्रकारों, संपादकों, अनुवादकों और वीडियो संवाददाताओं का स्वागत करते हैं।</p>',
    'Careers | NEWZ LABEL',
    'करियर | न्यूज़ लेबल',
    'Journalism, translation and digital media career opportunities at NEWZ LABEL.',
    'न्यूज़ लेबल में पत्रकारिता और डिजिटल मीडिया करियर अवसर।'
  )
ON CONFLICT (slug) DO NOTHING;

-- 8. Site Settings & Social Links
INSERT INTO site_settings (key, value_json, group_name) VALUES
  ('brand', '{"name": "NEWZ LABEL", "tagline_en": "National Bilingual Digital Newsroom", "tagline_hi": "राष्ट्रीय द्विभाषी डिजिटल समाचार मंच", "primary_color": "#F20D18", "logo_path": "/images/newzlabel-logo.jpg", "breaking_enabled": true}'::jsonb, 'general'),
  ('social_links', '{"facebook": "https://facebook.com/newzlabel", "x": "https://x.com/newzlabel", "instagram": "https://instagram.com/newzlabel", "youtube": "https://youtube.com/@newzlabel", "whatsapp": "", "telegram": ""}'::jsonb, 'social'),
  ('automation', '{"cron_enabled": true, "fetch_interval_minutes": 60, "auto_ai_summary": true, "auto_ai_translate": true, "duplicate_similarity_threshold": 0.72, "max_items_per_source": 15}'::jsonb, 'automation'),
  ('seo_global', '{"default_title_en": "NEWZ LABEL — National Bilingual News Portal (English & Hindi)", "default_title_hi": "न्यूज़ लेबल — राष्ट्रीय द्विभाषी समाचार पोर्टल", "default_description_en": "Breaking news, national affairs, Chhattisgarh local news, politics, business, technology, sports and fact checks in English and Hindi.", "default_description_hi": "ब्रेकिंग न्यूज़, राष्ट्रीय समाचार, छत्तीसगढ़ की खबरें, राजनीति, बिज़नेस, टेक्नोलॉजी, खेल और फैक्ट चेक हिंदी और अंग्रेजी में।", "google_site_verification": "", "news_publication_name": "NEWZ LABEL"}'::jsonb, 'seo')
ON CONFLICT (key) DO NOTHING;

-- 9. Authorized Public RSS News Sources (Live Hourly Discovery Queue)
INSERT INTO news_sources (name, source_type, feed_url, language, default_category_id, priority, fetch_frequency_minutes, is_active, requires_attribution, attribution_text, license_note)
SELECT v.name, v.source_type, v.feed_url, v.language, c.id, v.priority, 60, TRUE, TRUE, v.attribution_text, v.license_note
FROM (VALUES
  ('Google News — India Top Stories (EN)', 'google_news_rss', 'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en', 'en', 'india', 100, 'Via Google News RSS / Original Publisher', 'Metadata & link attribution only; never reproduces paywalled full text'),
  ('Google News — India Top Stories (HI)', 'google_news_rss', 'https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi', 'hi', 'india', 98, 'Google News हिंदी / मूल प्रकाशक', 'Metadata & link attribution only'),
  ('Google News — Chhattisgarh & Raipur (HI)', 'google_news_rss', 'https://news.google.com/rss/search?q=Chhattisgarh+OR+Raipur+OR+Bilaspur+OR+Bhilai&hl=hi&gl=IN&ceid=IN:hi', 'hi', 'chhattisgarh', 95, 'Google News छत्तीसगढ़ / मूल प्रकाशक', 'Metadata & link attribution only'),
  ('Google News — Chhattisgarh & Raipur (EN)', 'google_news_rss', 'https://news.google.com/rss/search?q=Chhattisgarh+OR+Raipur+OR+Bilaspur+OR+Durg&hl=en-IN&gl=IN&ceid=IN:en', 'en', 'chhattisgarh', 94, 'Via Google News RSS / Original Publisher', 'Metadata & link attribution only'),
  ('Press Information Bureau (PIB India)', 'agency_feed', 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', 'en', 'india', 90, 'Press Information Bureau, Government of India', 'Official Government of India public press releases'),
  ('BBC News — World', 'publisher_rss', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'en', 'world', 85, 'BBC News (Linked Attribution)', 'RSS headline & summary attribution with outbound link to BBC'),
  ('BBC News — Business & Technology', 'publisher_rss', 'https://feeds.bbci.co.uk/news/technology/rss.xml', 'en', 'technology', 80, 'BBC News Technology', 'RSS headline & summary attribution with outbound link'),
  ('Google News — Cricket & Sports (EN)', 'google_news_rss', 'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en', 'en', 'sports', 78, 'Via Google News Sports / Original Publisher', 'Metadata & link attribution only')
) AS v(name, source_type, feed_url, language, cat_slug, priority, attribution_text, license_note)
LEFT JOIN categories c ON c.slug = v.cat_slug
ON CONFLICT (feed_url) DO NOTHING;

-- 10. Dynamic Navigation Menus (Top, Main, Footer)
INSERT INTO navigation_menus (menu_location, label_en, label_hi, href, category_id, display_order, is_mega_menu, is_enabled)
SELECT v.loc, v.label_en, v.label_hi, v.href, c.id, v.ord, v.mega, TRUE
FROM (VALUES
  ('main', 'Home', 'होम', '/', NULL, 0, FALSE),
  ('main', 'Latest News', 'ताज़ा खबरें', '/latest', 'latest', 1, FALSE),
  ('main', 'India', 'भारत', '/india', 'india', 2, TRUE),
  ('main', 'World', 'दुनिया', '/world', 'world', 3, TRUE),
  ('main', 'Chhattisgarh', 'छत्तीसगढ़', '/local/chhattisgarh', 'chhattisgarh', 4, TRUE),
  ('main', 'Politics', 'राजनीति', '/politics', 'politics', 5, FALSE),
  ('main', 'Business', 'बिज़नेस', '/business', 'business', 6, TRUE),
  ('main', 'Economy', 'अर्थव्यवस्था', '/economy', 'economy', 7, FALSE),
  ('main', 'Technology', 'टेक्नोलॉजी', '/technology', 'technology', 8, TRUE),
  ('main', 'Startups', 'स्टार्टअप्स', '/startups', 'startups', 9, FALSE),
  ('main', 'Sports', 'खेल', '/sports', 'sports', 10, TRUE),
  ('main', 'Entertainment', 'मनोरंजन', '/entertainment', 'entertainment', 11, TRUE),
  ('main', 'Education', 'शिक्षा', '/education', 'education', 12, TRUE),
  ('main', 'Jobs & Careers', 'नौकरियां', '/jobs-careers', 'jobs-careers', 13, FALSE),
  ('main', 'Health', 'स्वास्थ्य', '/health', 'health', 14, FALSE),
  ('main', 'Opinion', 'विचार', '/opinion', 'opinion', 15, FALSE),
  ('main', 'Explainers', 'एक्सप्लेनर्स', '/explainers', 'explainers', 16, FALSE),
  ('main', 'Fact Check', 'फैक्ट चेक', '/fact-check', 'fact-check', 17, FALSE),
  ('main', 'Videos', 'वीडियो', '/videos', 'videos', 18, FALSE),
  ('main', 'Special Reports', 'विशेष रिपोर्ट', '/special-reports', 'special-reports', 19, FALSE),
  ('footer_editorial', 'About Us', 'हमारे बारे में', '/info/about-us', NULL, 1, FALSE),
  ('footer_editorial', 'Contact Us', 'संपर्क करें', '/info/contact-us', NULL, 2, FALSE),
  ('footer_editorial', 'Editorial Policy', 'संपादकीय नीति', '/info/editorial-policy', NULL, 3, FALSE),
  ('footer_editorial', 'Corrections Policy', 'सुधार नीति', '/info/corrections-policy', NULL, 4, FALSE),
  ('footer_editorial', 'Advertise With Us', 'विज्ञापन दें', '/info/advertise-with-us', NULL, 5, FALSE),
  ('footer_editorial', 'Careers', 'करियर', '/info/careers', NULL, 6, FALSE),
  ('footer_legal', 'Privacy Policy', 'गोपनीयता नीति', '/info/privacy-policy', NULL, 1, FALSE),
  ('footer_legal', 'Terms & Conditions', 'नियम और शर्तें', '/info/terms-and-conditions', NULL, 2, FALSE),
  ('footer_legal', 'Disclaimer', 'अस्वीकरण', '/info/disclaimer', NULL, 3, FALSE)
) AS v(loc, label_en, label_hi, href, cat_slug, ord, mega)
LEFT JOIN categories c ON c.slug = v.cat_slug
WHERE NOT EXISTS (
  SELECT 1 FROM navigation_menus nm WHERE nm.menu_location = v.loc AND nm.href = v.href
);
