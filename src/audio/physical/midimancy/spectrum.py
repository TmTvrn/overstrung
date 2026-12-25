"""MIDImancy's spectrum/duath/v2 kernel, with a local WAV analysis entry point."""
import array,math,cmath
from math import *
N=4096
w=[cmath.exp(-2j*pi*i/N) for i in range(N)]
rev=[int(f'{i:012b}'[::-1],2) for i in range(N)]
def spec(x,t,n=1700):
 k=round(t*12000)-n//2
 b=[x[k+i]*(1-cos(2*pi*i/n))/n if 0<=k+i<len(x) else 0 for i in range(n)]+[0]*(N-n)
 b=[b[i] for i in rev]
 h=1
 while h<N:
  for i in range(0,N,h*2):
   for j in range(i,i+h):
    v=b[j+h]*w[(j-i)*N//(2*h)]
    b[j+h]=b[j]-v;b[j]+=v
  h*=2
 return list(map(abs,b[:N//2]))
def peaks(b):
 return sorted([(b[i],(i+.5*(b[i-1]-b[i+1])/(b[i-1]+b[i+1]-2*b[i]))*12000/N) for i in range(2,len(b)-1) if b[i-1]<b[i]>b[i+1]],reverse=True)

if __name__ == '__main__':
    import argparse, subprocess, sys
    p = argparse.ArgumentParser(description='Compare the peaks of isolated local wire effects')
    p.add_argument('wav', nargs='+')
    p.add_argument('--at', type=float, default=0, help='release time in seconds')
    args = p.parse_args()
    for path in args.wav:
        data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1',
            '-ar', '12000', '-f', 'f32le', '-'])
        samples = array.array('f', data)
        if sys.byteorder != 'little':
            samples.byteswap()
        print(path)
        for t in (.05, .17, .36, .76, 1.5):
            if t + args.at >= len(samples) / 12000:
                continue
            # 80 ms window for onset and sustain, longer for the tail.
            found = peaks(spec(samples, t + args.at, 960 if t < .4 else 1700))
            print(f'{t:.2f}s', ' '.join(f'{f:.1f}Hz {20*log10(max(a,1e-10)):.1f}dB'
                for a, f in found[:8]))
