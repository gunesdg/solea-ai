-- SOLEA AI – Veri tutarlılık kontrolleri (tüm satırların 0 dönmesi beklenir)
SELECT N'iptal durumunda olup iptal kaydı olmayan' AS kontrol, COUNT(*) AS hatali_kayit FROM abonelik a LEFT JOIN iptal_kaydi i ON i.abonelik_id = a.abonelik_id WHERE a.durum = 'iptal' AND i.abonelik_id IS NULL
UNION ALL SELECT N'iptal kaydı olup durumu iptal olmayan', COUNT(*) FROM iptal_kaydi i JOIN abonelik a ON a.abonelik_id = i.abonelik_id WHERE a.durum <> 'iptal'
UNION ALL SELECT N'son değişiklik paketi güncel paketten farklı', COUNT(*) FROM abonelik a CROSS APPLY (SELECT TOP (1) yeni_paket_id FROM paket_degisikligi p WHERE p.abonelik_id = a.abonelik_id ORDER BY degisiklik_tarihi DESC, degisiklik_id DESC) s WHERE s.yeni_paket_id <> a.paket_id
UNION ALL SELECT N'kayıt tarihinden önce kullanım', COUNT(*) FROM kullanim_kaydi k JOIN kullanici u ON u.kullanici_id = k.kullanici_id WHERE k.tarih < u.kayit_tarihi
UNION ALL SELECT N'kapalı/askıda olup aktif aboneliği olan', COUNT(*) FROM kullanici u JOIN abonelik a ON a.kullanici_id = u.kullanici_id WHERE u.hesap_durumu <> 'aktif' AND a.durum = 'aktif'
UNION ALL SELECT N'ücretsiz pakete yapılan ödeme', COUNT(*) FROM odeme o JOIN abonelik a ON a.abonelik_id = o.abonelik_id WHERE a.paket_id = 1 AND NOT EXISTS (SELECT 1 FROM paket_degisikligi p WHERE p.abonelik_id = a.abonelik_id)
UNION ALL SELECT N'emekli modelin emeklilik sonrası kullanımı', COUNT(*) FROM kullanim_kaydi WHERE model_id = 2 AND tarih >= '2025-10-01'
UNION ALL SELECT N'yayın öncesi model kullanımı', COUNT(*) FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id WHERE k.tarih < m.yayin_tarihi
UNION ALL SELECT N'Ekip paketi olup kurumu olmayan', COUNT(*) FROM abonelik a JOIN kullanici u ON u.kullanici_id = a.kullanici_id WHERE a.paket_id = 5 AND u.organizasyon_id IS NULL
UNION ALL SELECT N'iptal tarihi abonelik başlangıcından önce', COUNT(*) FROM iptal_kaydi i JOIN abonelik a ON a.abonelik_id = i.abonelik_id WHERE i.iptal_tarihi < a.baslangic_tarihi;
