-- Only load this fixture into an empty test database after Goose migrations.
INSERT INTO users(id,name,email,password_hash,role) VALUES
 (1,'Rina Contoh','customer@example.test','disabled','Pelanggan biasa'),
 (2,'Doni Contoh','freelancer@example.test','disabled','Freelancer'),
 (3,'Ayu Contoh','outside@example.test','disabled','Pelanggan biasa');
INSERT INTO freelancer_profiles(user_id,display_name,skills,rate,description,portfolio_url)
 VALUES (2,'Doni','Go, React',500000,'Pengembangan website profil perusahaan','https://example.test/');
INSERT INTO projects(id,name,scope,budget,revision_quota,revisions_used) VALUES
 (1,'Website Profil Perusahaan','Lima halaman statis',2000000,2,1),(2,'Proyek terpisah','',0,0,0);
INSERT INTO members(project_id,user_id) VALUES (1,1),(1,2),(2,3);
INSERT INTO project_clauses(project_id,code,title,detail) VALUES
 (1,'K1','Cakupan','Lima halaman statis. Dashboard admin dan pembayaran online di luar cakupan.'),
 (1,'K2','Revisi','Dua putaran revisi minor untuk warna, huruf dan tata letak.');
INSERT INTO project_events(project_id,actor,action) VALUES (1,'Klien','Meminta revisi pada Beranda: ganti latar.');
INSERT INTO messages(id,project_id,sender_id,body) VALUES
 (1,1,1,'Ganti warna tombol dan huruf. Tambah dashboard admin dan pembayaran online.'),
 (2,1,2,'Baik, saya cek.'),
 (3,2,3,'Pesan proyek lain.');
