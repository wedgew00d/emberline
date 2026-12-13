from playwright.sync_api import sync_playwright
import time,sys,os
def launch(pw):
 return pw.chromium.launch(executable_path=os.environ.get("CHROME"),args=["--no-sandbox","--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader","--disable-dev-shm-usage","--disable-gpu-watchdog","--disable-background-timer-throttling"])
if __name__=='__main__':
 with sync_playwright() as pw:
  b=launch(pw)
  p=b.new_page()
  print(p.evaluate("""()=>{let gl=document.createElement('canvas').getContext('webgl2');return [gl?.getSupportedExtensions(),gl?.getParameter(gl.MAX_TEXTURE_SIZE)]}"""))
