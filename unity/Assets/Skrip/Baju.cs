using System.Collections.Generic;
using UnityEngine;

// Foto baju dipotong menjadi jaring segitiga, lalu tiap titiknya dipindah ke badan.
public class Baju
{
    public string nama, berkas;
    Vector2[] kerah;     // sudut leher kiri, tepi kerah depan, sudut leher kanan
    Vector4[] baris;     // x kiri, y kiri, x kanan, y kanan: bahu, ketiak, pinggang, ujung bawah
    Vector4[][] lenganBaju; // per baris x luar, y luar, x dalam, y dalam
    Texture2D foto;

    static Vector4 V(float a, float b, float c, float d) => new Vector4(a, b, c, d);
    static Vector2 P(float x, float y) => new Vector2(x, y);

    static Baju Panjang(string nama, string berkas) => new Baju
    {
        nama = nama, berkas = berkas,
        kerah = new[] { P(311, 267), P(437, 320), P(556, 265) },
        baris = new[] { V(196, 318, 682, 335), V(224, 530, 650, 530), V(229, 800, 636, 800), V(219, 1048, 642, 1048) },
        lenganBaju = new[]
        {
            new[] { V(135, 480, 224, 500), V(118, 700, 232, 700), V(112, 880, 214, 880), V(112, 1072, 196, 1070) },
            new[] { V(728, 480, 646, 520), V(739, 700, 638, 700), V(740, 880, 640, 880), V(738, 1072, 646, 1064) },
        },
    };

    public static readonly Baju[] Semua =
    {
        new Baju
        {
            nama = "Kaos Hitam", berkas = "hitam",
            kerah = new[] { P(506, 145), P(627, 237), P(749, 145) },
            baris = new[] { V(341, 203, 906, 192), V(365, 533, 917, 540), V(357, 800, 927, 800), V(352, 1162, 932, 1162) },
            lenganBaju = new[]
            {
                new[] { V(222, 345, 313, 578), V(108, 491, 261, 622) },
                new[] { V(1036, 345, 966, 580), V(1167, 500, 1020, 622) },
            },
        },
        new Baju
        {
            nama = "Kaos Putih", berkas = "putih",
            kerah = new[] { P(517, 97), P(622, 212), P(729, 97) },
            baris = new[] { V(271, 231, 977, 210), V(344, 540, 916, 542), V(340, 850, 916, 850), V(338, 1155, 918, 1159) },
            lenganBaju = new[]
            {
                new[] { V(170, 320, 290, 565), V(84, 412, 240, 575) },
                new[] { V(1086, 300, 985, 560), V(1182, 383, 1060, 575) },
            },
        },
        new Baju
        {
            nama = "Kaos Merah", berkas = "merah",
            kerah = new[] { P(533, 97), P(636, 176), P(735, 99) },
            baris = new[] { V(283, 210, 970, 220), V(368, 504, 899, 515), V(352, 850, 885, 850), V(338, 1128, 888, 1145) },
            lenganBaju = new[]
            {
                new[] { V(192, 325, 300, 550), V(134, 470, 326, 561) },
                new[] { V(1035, 350, 945, 562), V(1107, 508, 937, 578) },
            },
        },
        Panjang("Hijau Panjang", "hijau"),
        Panjang("Cokelat Panjang", "cokelat"),
    };

    // Muat foto dari Resources/baju, lalu lubangi bagian dalam kerah belakang.
    public Texture2D Foto()
    {
        if (foto != null) return foto;
        var data = Resources.Load<TextAsset>("baju/" + berkas);
        foto = new Texture2D(2, 2, TextureFormat.RGBA32, false);
        foto.LoadImage(data.bytes);
        foto.wrapMode = TextureWrapMode.Clamp;

        var piksel = foto.GetPixels32();
        float sudut = (kerah[0].y + kerah[2].y) * 0.5f;
        for (int x = (int)kerah[0].x; x <= (int)kerah[2].x; x++)
        {
            float f = Mathf.InverseLerp(kerah[0].x, kerah[2].x, x);
            int batas = (int)(sudut + (kerah[1].y - sudut) * Mathf.Sin(Mathf.PI * f));
            for (int y = 0; y < batas; y++) piksel[(foto.height - 1 - y) * foto.width + x].a = 0;
        }
        foto.SetPixels32(piksel);
        foto.Apply();
        return foto;
    }

    public class Jaring
    {
        public readonly List<Vector2> titik = new List<Vector2>();  // posisi di gambar kamera
        public readonly List<Vector2> sumber = new List<Vector2>(); // posisi di foto
        public readonly List<int> segitiga = new List<int>();

        public void Tambah(Vector2[][] asal, Vector2[][] tujuan)
        {
            int awal = titik.Count, kolom = asal[0].Length;
            for (int r = 0; r < asal.Length; r++)
            {
                sumber.AddRange(asal[r]);
                titik.AddRange(tujuan[r]);
            }
            for (int r = 0; r + 1 < asal.Length; r++)
                for (int c = 0; c + 1 < kolom; c++)
                {
                    int i = awal + r * kolom + c;
                    segitiga.AddRange(new[] { i, i + 1, i + kolom, i + 1, i + kolom + 1, i + kolom });
                }
        }
    }

    const float Atas = -0.14f;
    static readonly float[] Kolom = { 0f, 0.33f, 0.5f, 0.67f, 1f };

    // Urutan segitiga = urutan gambar: lengan di belakang, badan, lengan di depan.
    public Jaring Pasang(Badan b)
    {
        var j = new Jaring();
        bool kiriDepan = Menyilang(b, b.kiri), kananDepan = Menyilang(b, b.kanan);
        if (!kiriDepan) Lengan(j, b, 0);
        if (!kananDepan) Lengan(j, b, 1);
        Torso(j, b);
        if (kiriDepan) Lengan(j, b, 0);
        if (kananDepan) Lengan(j, b, 1);
        return j;
    }

    static bool Menyilang(Badan b, Lengan l)
    {
        float u = Vector2.Dot(l.pergelangan - b.tengahBahu, b.arahSamping) / b.lebar;
        float v = Vector2.Dot(l.pergelangan - b.tengahBahu, b.arahBawah) / b.lebar;
        return Mathf.Abs(u) < 0.5f && v > -0.2f && v < 1.5f;
    }

    void Torso(Jaring j, Badan b)
    {
        var s = baris[0];
        var asal = new Vector2[baris.Length][];
        asal[0] = new[] { P(s.x, s.y), kerah[0], P(kerah[1].x, (kerah[0].y + kerah[2].y) * 0.5f), kerah[2], P(s.z, s.w) };
        for (int r = 1; r < baris.Length; r++)
        {
            asal[r] = new Vector2[Kolom.Length];
            for (int c = 0; c < Kolom.Length; c++)
                asal[r][c] = Vector2.Lerp(P(baris[r].x, baris[r].y), P(baris[r].z, baris[r].w), Kolom[c]);
        }

        float ujung = Mathf.Max(0.52f, b.lebarPinggul / b.lebar * 0.5f + 0.24f);
        var tujuan = new Vector2[baris.Length][];
        tujuan[0] = new[] { b.Di(-0.6f, -0.04f), b.Di(-0.2f, Atas), b.Di(0, Atas), b.Di(0.2f, Atas), b.Di(0.6f, -0.04f) };
        float[] lebarBaris = { 0.57f, 0.52f, ujung }, tinggi = { 0.31f, 0.7f, 1.1f };
        for (int r = 1; r < baris.Length; r++)
        {
            tujuan[r] = new Vector2[Kolom.Length];
            for (int c = 0; c < Kolom.Length; c++) tujuan[r][c] = b.Di((Kolom[c] * 2 - 1) * lebarBaris[r - 1], tinggi[r - 1]);
        }
        j.Tambah(asal, tujuan);
    }

    void Lengan(Jaring j, Badan b, int sisi)
    {
        var l = sisi == 0 ? b.kiri : b.kanan;
        float tanda = sisi == 0 ? -1 : 1;
        var rows = lenganBaju[sisi];
        bool panjang = rows.Length > 2;
        var mulai = l.bahu + b.arahSamping * (-tanda * b.lebar * 0.07f) + b.arahBawah * (b.lebar * 0.09f);
        var jalur = panjang
            ? new[] { mulai, l.siku, Vector2.Lerp(l.siku, l.pergelangan, 0.95f) }
            : new[] { mulai, Vector2.Lerp(mulai, l.siku, 0.7f) };

        // baris pertama = garis sambungan dengan badan
        var s = sisi == 0 ? P(baris[0].x, baris[0].y) : P(baris[0].z, baris[0].w);
        var a = sisi == 0 ? P(baris[1].x, baris[1].y) : P(baris[1].z, baris[1].w);
        var bahu = b.Di(tanda * 0.6f, -0.04f);
        var ketiak = b.Di(tanda * 0.57f, 0.31f);
        var asal = new Vector2[rows.Length + 1][];
        var tujuan = new Vector2[rows.Length + 1][];
        asal[0] = new[] { s, (s + a) * 0.5f, a };
        tujuan[0] = new[] { bahu, (bahu + ketiak) * 0.5f, ketiak };

        for (int i = 0; i < rows.Length; i++)
        {
            float t = (i + 1f) / rows.Length;
            var luar = P(rows[i].x, rows[i].y);
            var dalam = P(rows[i].z, rows[i].w);
            asal[i + 1] = new[] { luar, (luar + dalam) * 0.5f, dalam };
            Sepanjang(jalur, panjang ? t : 0.15f + t * 0.85f, out var pusat, out var arah);
            float setengah = b.lebar * (panjang ? 0.18f - t * 0.09f : 0.2f - t * 0.06f);
            var n = new Vector2(-arah.y, arah.x) * (sisi == 0 ? 1 : -1);
            tujuan[i + 1] = new[] { pusat + n * setengah, pusat, pusat - n * setengah };
        }
        j.Tambah(asal, tujuan);
    }

    static void Sepanjang(Vector2[] jalur, float t, out Vector2 titik, out Vector2 arah)
    {
        float total = 0;
        for (int k = 1; k < jalur.Length; k++) total += Vector2.Distance(jalur[k - 1], jalur[k]);
        float sisa = t * total;
        int i = 0;
        while (i < jalur.Length - 2 && sisa > Vector2.Distance(jalur[i], jalur[i + 1])) sisa -= Vector2.Distance(jalur[i], jalur[i++ + 1]);
        float panjang = Vector2.Distance(jalur[i], jalur[i + 1]);
        titik = Vector2.LerpUnclamped(jalur[i], jalur[i + 1], panjang > 0 ? sisa / panjang : 0);
        arah = (jalur[i + 1] - jalur[i]).normalized;
    }
}
