import sqlite3,json,pathlib
out=pathlib.Path(__file__).resolve().parents[2]/'docs/full-audit-2026-12-11/sql-chapter-2026-12-12'
c=sqlite3.connect(':memory:');c.execute('PRAGMA foreign_keys=ON')
c.executescript("CREATE TABLE SinhVien(ma_sv INTEGER PRIMARY KEY,ten TEXT NOT NULL,lop TEXT NOT NULL);CREATE TABLE DangKy(ma_sv INTEGER REFERENCES SinhVien(ma_sv),mon TEXT,diem INTEGER,PRIMARY KEY(ma_sv,mon));INSERT INTO SinhVien VALUES(1,'An','CNTT1'),(2,'Bình','CNTT1'),(3,'Chi','CNTT2');INSERT INTO DangKy VALUES(1,'SQL',8),(1,'WEB',6),(2,'SQL',9);")
checks=[]
def check(name,sql,expected,args=()):
 actual=[list(x) for x in c.execute(sql,args).fetchall()];assert actual==expected,(name,actual,expected);checks.append(dict(name=name,sql=sql,parameters=args,actual=actual,expected=expected,passed=True))
check('filter-sort',"SELECT ma_sv,diem FROM DangKy WHERE mon='SQL' AND diem>=8 ORDER BY diem DESC,ma_sv ASC",[[2,9],[1,8]])
check('group-count','SELECT mon,COUNT(*) FROM DangKy GROUP BY mon ORDER BY mon',[['SQL',2],['WEB',1]])
for n in range(11):check('threshold-'+str(n),"SELECT ma_sv,diem FROM DangKy WHERE mon='SQL' AND diem>=? ORDER BY diem DESC,ma_sv ASC",[[i,d]for i,d in [(2,9),(1,8)]if d>=n],(n,))
for kind,expected in [('INNER',[['An','SQL',8],['An','WEB',6],['Bình','SQL',9]]),('LEFT',[['An','SQL',8],['An','WEB',6],['Bình','SQL',9],['Chi',None,None]])]:check(kind+'-join',f'SELECT s.ten,d.mon,d.diem FROM SinhVien s {kind} JOIN DangKy d ON s.ma_sv=d.ma_sv ORDER BY s.ma_sv,d.mon',expected)
for name,sql in [('duplicate-composite-key',"INSERT INTO DangKy VALUES(1,'SQL',10)"),('foreign-key',"INSERT INTO DangKy VALUES(99,'SQL',7)")]:
 try:c.execute(sql);raise AssertionError('Constraint did not reject')
 except sqlite3.IntegrityError as e:checks.append(dict(name=name,rejected=True,reason=str(e),passed=True))
c.rollback();c.executescript("CREATE TABLE ChoHoc(ma_lop TEXT PRIMARY KEY,con_lai INTEGER);CREATE TABLE DangKyMoi(ma_sv INTEGER,ma_lop TEXT);INSERT INTO ChoHoc VALUES('SQL',5);")
for ending,expected in [('ROLLBACK',[[5,0]]),('COMMIT',[[4,1]])]:
 c.execute('BEGIN');c.execute("UPDATE ChoHoc SET con_lai=con_lai-1 WHERE ma_lop='SQL'");c.execute("INSERT INTO DangKyMoi VALUES(3,'SQL')")
 check(ending+'-working-state','SELECT con_lai,(SELECT COUNT(*) FROM DangKyMoi) FROM ChoHoc',[[4,1]])
 c.execute(ending);check(ending+'-result','SELECT con_lai,(SELECT COUNT(*) FROM DangKyMoi) FROM ChoHoc',expected)
(out/'oracle.json').write_text(json.dumps(dict(engine='SQLite in-memory independent oracle for shared SQL subset; PostgreSQL-specific concurrency not tested',checks=checks),ensure_ascii=False,indent=2));print(json.dumps({'oracleChecks':len(checks),'passed':True}))
