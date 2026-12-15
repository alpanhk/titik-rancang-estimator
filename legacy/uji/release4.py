from pathlib import Path
def fix(f,*pairs):
 p=Path(f);s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
fix('src/main.rs',('mod grid;','mod grid;\nmod locale;'),('        a.refresh();','''        if let Ok(buf)=fs::read(local().join("display.json")){
         if let Ok((dark,en))=serde_json::from_slice::<(bool,bool)>(&buf){a.tools.dark=dark;a.tools.english=en;if dark{ctx.set_visuals(e::Visuals::dark());}}
        }
        a.refresh();'''),('        self.poll(ctx);','''        locale::set_english(self.tools.english);
        let pref=(self.tools.dark,self.tools.english);
        self.poll(ctx);'''),('        self.toolbar(ctx);','''        self.toolbar(ctx);
        if pref!=(self.tools.dark,self.tools.english){
        let _=fs::write(local().join("display.json"),serde_json::to_vec(&(self.tools.dark,self.tools.english)).unwrap());ctx.request_repaint();
        }'''),('T::new(match k {','T::new(crate::locale::tr(match k {'),('_ => "PELAKSANAAN",\n                            })','_ => "PELAKSANAAN",\n                            }))'),('T::new(*name).strong()','T::new(crate::locale::tr(*name)).strong()'),('self.tools.undo.clear();','self.tools.pages.clear();self.tools.undo.clear();'),('v4.0 RC3','v4.0.0'),('Bahasa navigasi / Navigation language','Bahasa antarmuka / Interface language'),('            && (self.sheet.is_some()','            && (self.sheet.is_some()'))
fix('src/grid.rs',('T::new(h).strong()', 'T::new(crate::locale::tr(h)).strong()'))
fix('revit/App.cs',('if (active?.Doc.Equals(e.GetDocument()) == true) selected = Scope.Selection(active.Doc, e.GetReferences());','''if (active?.Doc.Equals(e.GetDocument()) == true){
                selected = Scope.Selection(active.Doc, e.GetReferences());
                pane.Follow(selected,active.Pending||active.Scan!=null);
            }'''),('            pane.Display(active.Data!);','            pane.Display(active.Data!);\n            pane.Follow(selected,false);'))
fix('revit/EstimatorPane.xaml',('                <TextBlock x:Name="Current"', '''                <CheckBox x:Name="FollowSelection" IsChecked="True" Margin="0,5,0,2" Content="Panduan elemen terpilih" />
                <TextBlock x:Name="Assistant" TextWrapping="Wrap" Margin="0,3,0,5" Foreground="#145C57" FontWeight="SemiBold"/>
                <TextBlock x:Name="Current"'''))
fix('revit/EstimatorPane.xaml.cs',('        data = null;', '        Assistant.Text="";\n        data = null;'),('        data = snapshot;', '        Assistant.Text="";\n        data = snapshot;'),('    void Selected(object sender,',r'''    internal void Follow(HashSet<string> selection,bool pending){
        Assistant.Text="";
        if(FollowSelection.IsChecked!=true||selection.Count==0)return;
        if(pending||data==null||data.Stale){Assistant.Text="Ambil volume atau sinkronkan untuk melihat panduan terbaru.";return;}
        if(selection.Count>1){Assistant.Text=selection.Count+" elemen dipilih. Pilih satu untuk meninjau detail.";return;}
        var rows=data.Rows.Where(r=>selection.Contains(r.Link.Length==0?r.Uid:r.Link+"/"+r.Uid)).ToList();
        if(rows.Count==0){Assistant.Text="Elemen di luar hasil. Periksa lingkup, kategori dan TR_Exclude.";return;}
        var first=rows[0];
        if(rows.Any(r=>r.Stale)){Assistant.Text="Data lama. Sinkronkan ulang.";return;}
        var measures=string.Join(" • ",rows.Where(r=>r.Quantity>0 && r.Material.Length==0).Take(5).Select(r=>r.Label+" "+r.Display+" "+r.Unit));
        var hint=first.Category switch{
            "Dinding"=>"Periksa pasangan, plester, acian dan cat per sisi. Jangan kurangi bukaan dua kali.",
            "Lantai"=>"Periksa pelat dan finishing terpisah. Pilih lapisan hanya pada zona yang sesuai.",
            "Kolom struktur" or "Fondasi" or "Rangka struktur"=>"Periksa volume beton, luas cetakan bersih dan pembesian.",
            "Pipa" or "Konduit" or "Ducting"=>"Pisahkan panjang segmen dan jumlah sambungan.",
            _=>"Cocokkan sumber ukur dan satuan dengan AHSP."
        };
        Assistant.Text=first.Category+" • "+first.TypeName+" • "+(first.Zone==""?"tanpa zona":first.Zone)+"\n"+measures+"\n"+hint;
    }
    void Selected(object sender,'''))
fix('revit/tests/Program.cs',('        var size = new Size(350, 720);','''        pane.Display(batch);
        pane.Follow(new HashSet<string>{host.Uid},false);
        Check(pane.Assistant.Text.Contains(host.TypeName),"Panduan mengikuti elemen model");
        pane.Follow(new HashSet<string>{"link-A/"+host.Uid},true);
        Check(pane.Assistant.Text.Contains("sinkronkan"),"Panduan menahan data lama");
        pane.Follow(new HashSet<string>{"di-luar"},false);
        Check(pane.Assistant.Text.Contains("lingkup"),"Panduan lingkup salah");
        pane.Follow(new HashSet<string>{host.Uid},false);
        var size = new Size(350, 720);'''))
for f in ['Cargo.toml','Cargo.lock','setup.iss','revit/TitikRancang.Revit.csproj']:
 fix(f,('4.0.0-rc.3','4.0.0'))
fix('setup.iss',('4-RC3-','4.0.0-'),('revit-rc3','revit-4.0.0'),('[Files]',r'''[Files]
Source: "PANDUAN-4.txt"; DestDir: "{app}"; Flags: ignoreversion'''),('[Icons]',r'''[Icons]
Name: "{group}\Panduan 4.0"; Filename: "{app}\PANDUAN-4.txt"'''))
fix('revit/README.md',('RC2','4.0'),('revit-rc2','revit-4.0.0')) if 'RC2' in Path('revit/README.md').read_text() else fix('revit/README.md',('RC3','4.0'),('revit-rc3','revit-4.0.0'))

