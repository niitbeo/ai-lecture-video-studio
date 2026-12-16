CREATE TABLE khoa (ma_khoa INTEGER PRIMARY KEY);
CREATE TABLE giang_vien (ma_gv INTEGER PRIMARY KEY);
CREATE TABLE sinh_vien (
  ma_sv INTEGER PRIMARY KEY,
  ho_ten VARCHAR(120),
  email VARCHAR(150),
  ma_khoa INTEGER REFERENCES khoa(ma_khoa),
  nguoi_huong_dan INTEGER REFERENCES giang_vien(ma_gv),
  nguoi_phan_bien INTEGER REFERENCES giang_vien(ma_gv),
  so_tin_chi_tich_luy DECIMAL(12,4)
);
CREATE TABLE hoc_phan (ma_hp INTEGER PRIMARY KEY, hoc_phan_truoc INTEGER REFERENCES hoc_phan(ma_hp));
CREATE TABLE dang_ky (
  ma_sv INTEGER REFERENCES sinh_vien(ma_sv),
  ma_hp INTEGER REFERENCES hoc_phan(ma_hp),
  PRIMARY KEY (ma_sv, ma_hp)
);
