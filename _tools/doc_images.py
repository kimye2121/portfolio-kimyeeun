"""PDF 미리보기 그림 만들기: assets/docs/<이름>.pdf -> assets/img/doc/<이름>/<쪽>.webp
PDF를 바꾼 뒤 실행: python _tools/doc_images.py teum-plan   (이름을 안 주면 전부)
쪽수가 달라지면 assets/line.js 의 DOCS 도 고치고 ?v 를 올린다."""
import io, os, sys, glob, shutil
from concurrent.futures import ProcessPoolExecutor
import pymupdf
from PIL import Image

SKIP = {'ikea-pilot'}   # 사이트에 링크 없음

def one(job):
    path, i, out = job
    with pymupdf.open(path) as d:
        p = d[i]
        width = 1600 if p.rect.width > p.rect.height else 1588
        z = width / p.rect.width
        pix = p.get_pixmap(matrix=pymupdf.Matrix(z, z), alpha=False)
    Image.frombytes('RGB', (pix.width, pix.height), pix.samples).save(out, 'WEBP', quality=80, method=4)
    return os.path.getsize(out)

if __name__ == '__main__':
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
    names = sys.argv[1:] or [os.path.basename(f)[:-4] for f in sorted(glob.glob('assets/docs/*.pdf'))]
    jobs = []
    for n in names:
        if n in SKIP: continue
        path, folder = f'assets/docs/{n}.pdf', f'assets/img/doc/{n}'
        shutil.rmtree(folder, ignore_errors=True); os.makedirs(folder)
        with pymupdf.open(path) as d:
            jobs += [(path, i, f'{folder}/{i + 1}.webp') for i in range(len(d))]
            print(n, len(d), '쪽', '가로' if d[0].rect.width > d[0].rect.height else '세로')
    with ProcessPoolExecutor() as ex:
        total = sum(ex.map(one, jobs, chunksize=4))
    print('그림', len(jobs), '장', round(total / 1e6, 1), 'MB')
