// Freestanding browser kernel. Layout at the exported heap base:
// planar BGR float shading, original RGBA8, destination RGBA8.
using Byte = unsigned char;
static float clamp(float x,float lo,float hi){return x<lo?lo:x>hi?hi:x;}
static float mix(float a,float b,float t){return a+t*(b-a);}
constexpr int N=256, plane=N*N;

extern "C" void prepare(float* map,int w,int h){
    auto src=reinterpret_cast<Byte*>(map+3*plane);
    float dx=w/256.f, dy=h/256.f;
    for(int y=0;y<N;y++) for(int x=0;x<N;x++){
        float sums[3]={};
        float left=x*dx, top=y*dy, right=left+dx, bottom=top+dy;
        for(int j=int(top);j<bottom;j++) for(int i=int(left);i<right;i++){
            float area=(clamp(right-i,0,1)-clamp(left-i,0,1))*
                       (clamp(bottom-j,0,1)-clamp(top-j,0,1));
            for(int c=0;c<3;c++) sums[c]+=src[4*(j*w+i)+2-c]*area;
        }
        for(int c=0;c<3;c++) map[c*plane+y*N+x]=sums[c]/(255*dx*dy);
    }
}

extern "C" int clean(float* map,int w,int h,float power,float white){
    auto src=reinterpret_cast<Byte*>(map+3*plane), dst=src+4*w*h;
    // Estimate bright paper at P98 to ignore isolated glare.
    int hist[256]={};
    for(int k=0;k<plane;k++){
        float v=(map[k]+2*map[k+plane]+map[k+2*plane])*0.25f;
        hist[int(clamp(v*255,0,255))]++;
    }
    int ref=255,count=0;
    while(ref>0 && (count+=hist[ref])<plane/50) --ref;
    float target=mix(ref/255.f,1,white);
    for(int y=0;y<h;y++){
        float fy=clamp((y+.5f)*256/h-.5f,0,255);
        int j=int(fy), down=j==255?0:256;
        for(int x=0;x<w;x++){
            float fx=clamp((x+.5f)*256/w-.5f,0,255);
            int i=int(fx), right=i==255?0:1, p=4*(y*w+x);
            float rgb[3];
            for(int c=0;c<3;c++){
                auto m=map+(2-c)*plane+j*256+i;
                float s=mix(mix(m[0],m[right],fx-i),mix(m[down],m[down+right],fx-i),fy-j);
                rgb[c]=src[p+c]*mix(1,clamp(target/clamp(s,.05f,2),1,5),power);
            }
            float low=__builtin_fminf(rgb[0],__builtin_fminf(rgb[1],rgb[2]));
            float paper=clamp((low-172)/70,0,1);
            for(int c=0;c<3;c++)
                dst[p+c]=Byte(clamp(mix(rgb[c],255,white*paper*paper)+.5f,0,255));
            dst[p+3]=src[p+3];
        }
    }
    return ref;
}
