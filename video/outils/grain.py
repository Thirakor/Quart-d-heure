"""Le grain posé sur la nuit de la fin : sans lui, le dégradé sombre se découpe en anneaux. python3 outils/grain.py
Une tuile de 256 px, blanche, presque transparente (0 à 6 sur 255) ; toujours la même, car le tirage est fixe."""
import random, struct, zlib
N, tirage = 256, random.Random(15)
bloc = lambda nom, d: struct.pack(">I", len(d)) + nom + d + struct.pack(">I", zlib.crc32(nom + d))
lignes = b"".join(b"\0" + b"".join(bytes((255, tirage.randint(0, 3) + tirage.randint(0, 3))) for _ in range(N)) for _ in range(N))
open(__file__.rsplit("/", 1)[0] + "/../assets/fonds/grain.png" if "/" in __file__ else "../assets/fonds/grain.png", "wb").write(
    b"\x89PNG\r\n\x1a\n" + bloc(b"IHDR", struct.pack(">IIBBBBB", N, N, 8, 4, 0, 0, 0)) + bloc(b"IDAT", zlib.compress(lignes, 9)) + bloc(b"IEND", b""))
