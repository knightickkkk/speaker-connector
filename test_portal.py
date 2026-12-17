"""Synthetic records in a fresh browser. Requires Playwright, openpyxl, reportlab and python-docx."""
import io, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from reportlab.pdfgen import canvas
from docx import Document
from openpyxl import load_workbook
root=Path(__file__).resolve().parent
sample=['Sample Speaker','speaker@example.org','+91 9876543210','Role: Chemical engineer','Skills: Chemical engineering, Machine learning','About me','I teach process modelling.','Experience','Faculty for eight years']
def cv_files():
    pdf=io.BytesIO()
    c=canvas.Canvas(pdf)
    for i,line in enumerate(sample): c.drawString(40,740-i*19,line)
    c.save()
    doc=Document()
    for line in sample: doc.add_paragraph(line)
    word=io.BytesIO()
    doc.save(word)
    return {'pdf':pdf.getvalue(),'docx':word.getvalue(),'txt':'\n'.join(sample).encode()}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    p=browser.new_page()
    errors=[]
    p.on('pageerror',lambda err:errors.append(str(err)))
    def serve(r):
        url=r.request.url.split('?')[0]
        assert url.startswith('https://localhost/')
        file=root/(url.split('localhost/')[1] or 'index.html')
        if file.name=='store.js':
            return r.fulfill(body="const cloudURL='', publicKey=''\n"+'const sharedMode'+file.read_text().split('const sharedMode',1)[1],content_type='text/javascript')
        r.fulfill(path=file)
    p.route('**/*',serve)
    p.set_default_timeout(5500)
    p.goto('https://localhost/')
    expect(p.locator('article')).to_have_count(15)
    p.click('#topicBtn')
    for topic in ('Chemical engineering','AI & machine learning'):
        p.fill('#findTopic',topic)
        p.locator('.leaf').first.click()
    p.click('#applyTopics')
    p.select_option('#match','all')
    print(p.locator('.name').all_inner_texts())
    assert set(p.locator('.name').all_inner_texts())=={'Kishalay Mitra','Lopamudra Giri'}
    def account(role,new=True):
        p.click('#account')
        if new:
            p.click('#switchAuth')
            p.select_option('[name=kind]',role)
        p.fill('#auth [name=email]',role+'@example.org')
        p.fill('#auth [name=password]','synthetic testing only')
        p.click('#authGo')
        p.wait_for_selector('#create')
    account('speaker')
    p.click('#create')
    for ext,content in cv_files().items():
        p.fill('#record [name=name]','')
        p.set_input_files('#cv',{'name':'sample.'+ext,'mimeType':'application/octet-stream','buffer':content})
        expect(p.locator('#record [name=name]')).to_have_value('Sample Speaker')
        expect(p.locator('#record [name=email]')).to_have_value('speaker@example.org')
        expect(p.locator('#record [name=experience]')).to_have_value(sample[-1])
        print(ext,p.inner_text('#scan'))
    p.click('#commitRecord')
    p.wait_for_selector('[data-excel]')
    with p.expect_download() as d:p.click('[data-excel]')
    rows=list(load_workbook(io.BytesIO(d.value.path().read_bytes())).active.values)
    assert dict(zip(*rows))['email']=='speaker@example.org'
    with p.expect_download() as d:p.click('[data-json]')
    assert json.loads(d.value.path().read_text())['experience']==sample[-1]
    p.click('#account')
    account('org')
    expect(p.locator('#board')).to_contain_text('0 shared')
    p.click('#create')
    for k,v in dict(name='Test forum',org='Test Institute',city='Chennai',date='2099-10-10',skills='AI',bio='Student seminar').items():
        p.fill('#record [name='+k+']',v)
    p.check('#share')
    p.click('#commitRecord')
    p.wait_for_selector('[data-edit]')
    p.click('#account')
    account('speaker',False)
    expect(p.locator('#events')).to_contain_text('Test forum')
    p.click('#create')
    p.check('#share')
    p.click('#commitRecord')
    p.wait_for_selector('text=Shared with organizations')
    p.click('#account')
    account('org',False)
    p.select_option('#route','Member')
    expect(p.locator('.name')).to_have_text('Sample Speaker')
    p.click('.name')
    expect(p.locator('#to')).to_have_value('speaker@example.org')
    expect(p.locator('#detail')).to_contain_text('Faculty for eight years')
    assert not errors,errors
    print('Role, topic, export, visibility and invitation checks passed')
