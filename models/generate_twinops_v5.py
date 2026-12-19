r"""TwinOps V5: living infrastructure architectural-cutaway asset generator.

Run with Blender 4.3+ (tested with 4.3.2; editor-safe mesh creation):
  blender -b --factory-startup -P generate_twinops_v5.py -- --output ./models
  blender -b --factory-startup -P generate_twinops_v5.py -- --output ./models --skip-render

In Blender's Scripting workspace, open this file and press Run Script.
Default Windows output: C:\Friega\models_v5 if C:\Friega exists and is writable.
Otherwise output is ~/TwinOps/models_v5 (your user home, not Program Files).
Use --output to choose a different directory.

facility.glb contains ONLY the non-interactive facility. Load all equipment instances
using layout.json (glTF Y-up coordinates) and map each record to its asset code.
facility_preview.glb contains the entire static assembled model for presentation.
Never load the assembled model and the individual templates simultaneously.
"""
import argparse
import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

PI = math.pi
UPPER_LEVEL = 2.90
TOP_LEVEL = 5.55
MATERIALS = {}
TEMPLATES = {}

def args():
    argv = sys.argv[sys.argv.index("--") + 1:] if bpy.app.background and "--" in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--output", default=None, help="Output directory (default: writable TwinOps project/home folder)")
    p.add_argument("--skip-render", action="store_true")
    p.add_argument("--resolution", type=int, default=1500)
    p.add_argument("--samples", type=int, default=48)
    return p.parse_args(argv)

def linear(v):
    return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4

def color(hexcode):
    s = hexcode.lstrip("#")
    return tuple(linear(int(s[i:i+2], 16) / 255) for i in (0, 2, 4)) + (1.0,)

def mat(name, hexc, rough=.66, metal=0.0, emission=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.diffuse_color = color(hexc)
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = color(hexc)
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    if emission:
        bs.inputs["Emission Color"].default_value = color(hexc)
        bs.inputs["Emission Strength"].default_value = emission
    MATERIALS[name] = m
    return m

def init_materials():
    for item in [
        ("ivory", "#F5F0E6", .78, 0), ("tile", "#E8E3D8", .8, 0),
        ("stone", "#D8D0C5", .76, 0), ("stone_dark", "#B2AA9D", .75, 0),
        ("charcoal", "#414340", .72, .035), ("rack", "#62645F", .62, .06),
        ("steel", "#A3A59D", .62, .12), ("vent", "#282D2B", .83, 0),
        ("vermilion", "#E54830", .63, .05), ("dark_red", "#A92D1C", .65, 0),
        ("rubber", "#363B36", .85, 0), ("copper", "#AE7750", .52, .35),
        ("display", "#202B29", .35, .03), ("white_mark", "#F5F0E6", .7, 0),
        ("pipe", "#8F988C", .52, .15), ("floor_joint", "#C8C1B4", .8, 0),
    ]:
        mat(*item)
    mat("Status_LED", "#44BF78", .35, 0, 1.8)
    mat("Status_WARNING", "#FFB52E", .35, 0, 2.6)
    mat("Status_CRITICAL", "#FF392A", .35, 0, 3.2)
    mat("Cable_cooling", "#4A7777", .48, .12)
    mat("Cable_power", "#927345", .49, .18)
    mat("Cable_network", "#566477", .55, .08)
    mat("Cable_fault", "#FF392A", .35, 0, 2.7)
    mat("Cable_risk", "#FFB52E", .35, 0, 2.0)
    mat("graphite", "#333735", .69, .04)
    mat("sand", "#D1C5B1", .82)
    mat("panel_white", "#EDE9DF", .75)
    mat("route_green", "#48816D", .78)
    mat("route_ochre", "#A5803F", .78)
    mat("glass", "#A5B6B6", .25, .1)
    mat("floor_border", "#B2A89B", .7)
    mat("Display_LED", "#C2D4B3", .55, 0, .25)
    mat("orange_LED", "#D68D4A", .5, 0, .25)

def reset():
    # Do not call read_factory_settings() while running from the Text Editor:
    # it destroys the current window/editor context.
    # This generator replaces the current scene; save existing work before running.
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for collection in list(bpy.data.collections):
        bpy.data.collections.remove(collection, do_unlink=True)
    TEMPLATES.clear()
    MATERIALS.clear()
    for material in list(bpy.data.materials):
        if material.users == 0:
            bpy.data.materials.remove(material)
    init_materials()
    bpy.context.view_layer.update()

def col(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c

def link_to(obj, collection):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    collection.objects.link(obj)

def empty(name, collection, parent=None, loc=(0,0,0)):
    o = bpy.data.objects.new(name, None)
    collection.objects.link(o)
    o.empty_display_type = "PLAIN_AXES"
    o.empty_display_size = .1
    o.parent = parent
    o.location = loc
    return o

def finish(obj, name, collection, material, parent):
    obj.name = name
    link_to(obj, collection)
    obj.parent = parent
    if material:
        obj.data.materials.append(MATERIALS[material])
    return obj

def mesh_object(name, verts, faces, collection, material, parent, xyz):
    m = bpy.data.meshes.new(name + "_Mesh")
    m.from_pydata(verts, [], faces)
    m.update()
    o = bpy.data.objects.new(name, m)
    collection.objects.link(o)
    o.parent = parent
    o.location = xyz
    if material:
        m.materials.append(MATERIALS[material])
    return o

def box(name, xyz, dims, material, collection, parent=None, bevel=.008):
    # Explicit vertices, without any active-object or 3D View operator.
    x,y,z = (v / 2 for v in dims)
    verts = [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
             (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    faces = [(3,2,1,0),(4,5,6,7),(0,1,5,4),
             (1,2,6,5),(2,3,7,6),(3,0,4,7)]
    o = mesh_object(name,verts,faces,collection,material,parent,xyz)
    if bevel > 0:
        mod = o.modifiers.new("Precision_edges", "BEVEL")
        mod.width = min(bevel, min(dims) * .3)
        mod.segments = 2
        mod.limit_method = "ANGLE"
        norm = o.modifiers.new("Weighted_normals", "WEIGHTED_NORMAL")
        norm.keep_sharp = True
    return o

def cylinder(name, xyz, radius, depth, material, collection, parent=None,
             axis="Z", segments=24):
    verts = [(radius*math.cos(2*PI*i/segments),radius*math.sin(2*PI*i/segments),z)
             for z in (-depth/2,depth/2) for i in range(segments)]
    faces = [tuple(reversed(range(segments))),tuple(range(segments,2*segments))]
    faces.extend((i,(i+1)%segments,(i+1)%segments+segments,i+segments)
                 for i in range(segments))
    o = mesh_object(name,verts,faces,collection,material,parent,xyz)
    o.rotation_euler=(PI/2,0,0) if axis=="Y" else ((0,PI/2,0) if axis=="X" else (0,0,0))
    for poly in o.data.polygons:
        poly.use_smooth = len(poly.vertices) == 4
    return o

def line(name, points, radius, material, collection, parent=None):
    cv = bpy.data.curves.new(name, "CURVE")
    cv.dimensions = "3D"
    cv.resolution_u = 2
    cv.bevel_depth = radius
    cv.bevel_resolution = 2
    spline = cv.splines.new("POLY")
    spline.points.add(len(points)-1)
    for p, co in zip(spline.points, points):
        p.co = (*co, 1)
    o = bpy.data.objects.new(name, cv)
    collection.objects.link(o)
    o.parent = parent
    o.data.materials.append(MATERIALS[material])
    return o

def label(name, content, xyz, size, material, collection, parent=None, front=False):
    cv = bpy.data.curves.new(name, "FONT")
    cv.body = content
    cv.size = size
    cv.align_x = "CENTER"
    cv.align_y = "CENTER"
    cv.extrude = .0004
    cv.resolution_u = 4
    o = bpy.data.objects.new(name, cv)
    collection.objects.link(o)
    o.parent = parent
    o.location = xyz
    if front:
        o.rotation_euler = (PI/2,0,0)
    o.data.materials.append(MATERIALS[material])
    return o

def beacon(c,r,height,width=.34):
    # Top lamp and two vertical side indicators, all independently recolorable.
    box("Status_beacon_mount",(0,0,height+.012),(width+.07,.16,.035),"charcoal",c,r,.009)
    box("StatusIndicator_Top",(0,0,height+.045),(width,.13,.055),"Status_LED",c,r,.015)
    cylinder("Beacon_collar",(0,0,height+.085),.073,.035,"charcoal",c,r,"Z",24)
    cylinder("StatusIndicator_Beacon",(0,0,height+.147),.062,.105,"Status_LED",c,r,"Z",24)

def health_frame(c,r,w,d,h):
    # Clearance around each footprint. Surface bars stay within allocated slots.
    x=w/2+.065
    y=d/2+.065
    for side in (-1,1):
        box("StatusIndicator_Floor",(side*x,0,.021),(.045,d+.13,.035),"Status_LED",c,r,.006)
        box("StatusIndicator_Floor",(0,side*y,.021),(w+.13,.045,.035),"Status_LED",c,r,.006)
    # Vertical signal bars face the aisle and are visible from the landing camera.
    for side in (-1,1):
        box("StatusIndicator_Side",(side*(w/2+.014),-d/2+.045,h*.68),(.024,.046,.46),"Status_LED",c,r,.005)

def make_rack():
    c = col("Template_SERVER")
    r = empty("SERVER_Template", c)
    # Open cabinet structure with recessed blade faces and strong vertical lines.
    w,d,h = .83,.92,2.06
    box("Base", (0,0,.075),(w,d,.15),"rack",c,r,.025)
    box("Back", (0,.43,1.05),(w,.055,1.88),"charcoal",c,r)
    for x in (-.39,.39):
        box("Side_panel",(x,0,1.05),(.055,d,1.88),"rack",c,r,.012)
        for y in (-.43,.43):
            box("Upright",(x,y,1.05),(.075,.075,1.96),"charcoal",c,r)
    box("Canopy",(0,0,2.04),(w,d,.12),"charcoal",c,r,.02)
    box("Top_vent",(0,0,2.106),(.57,.55,.012),"vent",c,r,0)
    for i in range(9):
        box("Top_grille",(0,-.23+i*.057,2.116),(.55,.016,.012),"steel",c,r,0)
    # Recessed front rails, fifteen individually detailed units.
    for x in (-.335,.335):
        box("Front_rail",(x,-.445,1.08),(.045,.05,1.78),"steel",c,r,.004)
    for i in range(14):
        z=.25+i*.113
        box(f"Blade_{i+1:02}",(0,-.385,z),(.62,.105,.094),"charcoal",c,r,.004)
        box(f"Blade_face_{i+1:02}",(-.052,-.447,z),(.45,.012,.074),"rack",c,r,0)
        for j in range(5):
            box("Vent",( -.245+j*.077,-.456,z),(.046,.008,.017),"vent",c,r,0)
        box("Latch",(.205,-.454,z),(.03,.026,.045),"steel",c,r,.002)
    # Distinct one-per-asset material and named status geometry.
    box("Panel_indicator",(.286,-.462,1.95),(.044,.018,.02),"Display_LED",c,r,.002)
    box("ID_plate",(-.105,-.463,1.95),(.23,.012,.045),"stone",c,r,.002)
    box("Brand_accent",(.39,-.463,1.07),(.026,.016,.34),"vermilion",c,r,.003)
    for row in range(9):
        box("Rear_air_vent",(0,.464,.69+row*.115),(.48,.012,.035),"vent",c,r,.001)
    box("Rear_power_rail",(.26,.471,1.11),(.075,.025,.93),"steel",c,r,.003)
    for row in range(6):
        box("Rear_power_socket",(.26,.487,.71+row*.135),(.039,.012,.04),"vent",c,r,.001)
    for x in (-.25,.25):
        box("Rear_connector",(x,.466,.36),(.12,.03,.14),"steel",c,r,.003)
        line("Rear_patch_cable",[(x,.48,.38),(x,.52,.20),(x+.1,.52,.08)],.012,"rubber",c,r)
    beacon(c,r,2.12)
    health_frame(c,r,.87,.96,2.06)
    # Side panel edge stripes, polished fasteners and readable bay detail.
    for x in (-.424,.424):
        box("Side_access_panel",(x,0,1.08),(.018,.63,1.42),"steel",c,r,.005)
        box("Side_panel_insert",(x*1.024,0,1.08),(.025,.58,1.35),"rack",c,r,.007)
        for z in (.46,1.65):
            box("Side_panel_latch",(x*1.061,-.22,z),(.025,.10,.045),"charcoal",c,r,.004)
        box("Vertical_trim",(x*1.063,.25,.98),(.019,.025,1.58),"vermilion",c,r,.003)
    for i in range(14):
        z=.25+i*.113
        box("Blade_activity",(.278,-.457,z),(.018,.008,.013),"Display_LED",c,r,0)
    return c,r

def fan(name, loc, c, parent, radius=.22):
    # A stationary ring plus a rotor empty. Rotate the rotor about its local Y axis.
    x,y,z=loc
    cylinder(name+"_recess",(x,y+.022,z),radius*1.12,.028,"vent",c,parent,"Y",48)
    cylinder(name+"_outer_ring",(x,y+.007,z),radius,.022,"steel",c,parent,"Y",48)
    cylinder(name+"_inner_dark",(x,y-.009,z),radius*.89,.012,"vent",c,parent,"Y",48)
    rotor = empty(name,c,parent,loc)
    for i in range(7):
        a=2*PI*i/7
        blade=box(f"{name}_Blade_{i+1}",
                  (math.sin(a)*radius*.47,-.033,math.cos(a)*radius*.47),
                  (radius*.30,.028,radius*.78),"steel",c,rotor,.009)
        blade.rotation_euler.y = a+.25
    cylinder("Hub",(0,-.049,0),radius*.22,.035,"charcoal",c,rotor,"Y")
    return rotor

def make_cooling():
    c=col("Template_COOLING")
    r=empty("COOLING_Template",c)
    box("Cooling_cabinet",(0,0,.91),(1.00,.96,1.82),"stone",c,r,.035)
    box("Cooling_base",(0,0,.07),(1.04,1.0,.14),"charcoal",c,r,.02)
    box("Service_front",(0,-.49,.94),(.91,.025,1.58),"stone_dark",c,r,.02)
    fan("Fan_01",(0,-.524,1.27),c,r,.29)
    fan("Fan_02",(0,-.524,.57),c,r,.29)
    box("Top_control_strip",(0,-.51,1.71),(.85,.035,.12),"charcoal",c,r,.004)
    box("Panel_indicator",(.34,-.532,1.71),(.05,.024,.034),"Display_LED",c,r,.003)
    box("Display",(-.18,-.533,1.71),(.28,.012,.066),"display",c,r,.004)
    for i in range(5):
        box("Display_tick",(-.28+i*.05,-.541,1.71),(.034,.006,.019),"Display_LED",c,r,0)
    for side in (-1,1):
        for j in range(7):
            box("Side_vent",(side*.507,0,.46+j*.085),(.013,.46,.027),"vent",c,r,0)
    for x,m in [(-.27,"pipe"),(.27,"vermilion")]:
        cylinder("Top_connector",(x,.25,1.89),.07,.18,m,c,r)
        line("Return_pipe",[(x,.25,1.97),(x,.44,1.97),(x,.60,1.8)],.048,m,c,r)
    beacon(c,r,1.84)
    health_frame(c,r,1.04,1.0,1.82)
    for x in (-.31,.31):
        box("Cooling_corner_trim",(x,-.512,.96),(.025,.025,1.5),"panel_white",c,r,.006)
    return c,r

def make_ups():
    c=col("Template_UPS")
    r=empty("UPS_Template",c)
    box("UPS_base",(0,0,.065),(.98,.85,.13),"charcoal",c,r,.021)
    box("UPS_casing",(0,0,.93),(.94,.81,1.78),"stone",c,r,.03)
    box("Front_door",(0,-.416,.95),(.85,.045,1.65),"ivory",c,r,.012)
    box("Control_panel",(0,-.447,1.54),(.64,.035,.24),"charcoal",c,r,.008)
    box("LCD",(-.12,-.469,1.55),(.31,.012,.112),"display",c,r,.003)
    for i in range(6):
        box("LCD_segment",(-.24+i*.042,-.478,1.55),(.032,.006,.048),"Display_LED",c,r,0)
    cylinder("Emergency_switch",(.22,-.484,1.55),.043,.031,"vermilion",c,r,"Y")
    box("Panel_indicator",(.31,-.471,1.64),(.045,.02,.024),"Display_LED",c,r,.002)
    for i in range(4):
        z=.27+i*.19
        box("Battery_drawer",(0,-.45,z),(.66,.028,.155),"stone_dark",c,r,.006)
        box("Drawer_handle",(0,-.481,z),(.22,.055,.024),"steel",c,r,.004)
    for j in range(8):
        box("Air_intake",(-.32+j*.09,-.448,1.19),(.04,.015,.10),"vent",c,r,.002)
    box("Door_seam",(.38,-.455,.91),(.009,.01,1.18),"charcoal",c,r,0)
    beacon(c,r,1.83)
    health_frame(c,r,.98,.87,1.78)
    return c,r

def make_network():
    c=col("Template_NETWORK")
    r=empty("NETWORK_Template",c)
    box("Network_base",(0,0,.06),(.83,.60,.12),"charcoal",c,r,.018)
    box("Network_back",(0,.275,.73),(.81,.04,1.33),"rack",c,r)
    for x in (-.385,.385):
        box("Side_rail",(x,0,.73),(.055,.59,1.32),"rack",c,r)
    box("Network_canopy",(0,0,1.43),(.83,.60,.08),"charcoal",c,r,.012)
    for row in range(5):
        z=.24+row*.223
        box("Switch_chassis",(0,-.03,z),(.69,.51,.162),"charcoal",c,r,.008)
        box("Port_panel",(0,-.29,z),(.64,.014,.123),"steel",c,r,.002)
        for j in range(12):
            x=-.287+j*.0515
            box("RJ45_port",(x,-.302,z+.01),(.035,.012,.042),"vent",c,r,.001)
        for j in (0,1,2,3):
            x=-.287+j*.0515
            line("Patch_lead",[(x,-.31,z+.01),(x,-.37,z-.025),
                 (.29,-.37,z-.07),(.33,-.29,z-.08)],.0055,
                 "vermilion" if j==0 else "rubber",c,r)
    box("Panel_indicator",(.32,-.312,1.36),(.035,.02,.021),"Display_LED",c,r,.002)
    beacon(c,r,1.48)
    health_frame(c,r,.83,.62,1.43)
    return c,r

def build_facility():
    c=col("Facility_Architecture_V5")
    r=empty("Facility_Base",c)
    # A layered raised floor cutaway, with exposed routing at the front.
    # IMPORTANT: substrate finishes below tile bottoms. V1 used overlapping
    # tile/substrate surfaces that could z-fight in WebGL.
    box("Foundation_lower",(0,0,-.72),(13.0,9.15,.21),"graphite",c,r,.075)
    box("Foundation_sand",(0,0,-.515),(12.8,8.95,.20),"sand",c,r,.04)
    box("Raised_floor_rear",(0,.67,-.265),(12.58,7.34,.30),"graphite",c,r,.025)
    box("Substrate_rear",(0,.635,-.070),(12.38,7.27,.060),"floor_joint",c,r,.005)
    for x in (-4.645,4.645):
        box("Raised_floor_front_wing",(x,-3.67,-.265),(3.29,1.34,.30),"graphite",c,r,.025)
        box("Substrate_front_wing",(x,-3.635,-.070),(3.09,1.27,.060),"floor_joint",c,r,.005)
    for ix in range(12):
        for iy in range(8):
            if iy==0 and 3<=ix<=8: continue
            box("Raised_tile",(-5.5+ix,-3.5+iy,-.017),(.984,.984,.034),
                "tile" if (ix+iy)%7 else "ivory",c,r,.002)
    # Visible perimeter bands, not coplanar with the tile faces.
    for x in (-6.09,6.09):
        box("Perimeter_side",(x,0,-.015),(.17,8.49,.027),"floor_border",c,r,.002)
    for y in (-4.15,4.15):
        box("Perimeter_end",(0,y,-.015),(12.0,.28,.027),"floor_border",c,r,.002)
    # A front sectioned service window: routing exposed below the deck.
    for x in (-4.9,-3.28,-1.64,0,1.64,3.28,4.9):
        box("Front_support",(x,-4.37,-.267),(.12,.17,.28),"steel",c,r,.012)
    for height,material in [(-.19,"vermilion"),(-.27,"pipe"),(-.35,"route_ochre")]:
        line("Exposed_service_route",[(-5.98,-4.43,height),(5.98,-4.43,height)],.027,material,c,r)
    # Cutaway architectural rear bays and side wing.
    box("Rear_kickwall",(0,4.18,.32),(12.36,.15,.64),"stone",c,r,.025)
    box("Left_kickwall",(-6.10,1.65,.27),(.16,5.0,.54),"stone",c,r,.02)
    for x in (-6.08,-3.78,-1.28,1.28,3.78,6.08):
        box("Rear_structural_column",(x,4.11,1.35),(.15,.18,2.7),"graphite",c,r,.014)
        box("Rear_column_shoe",(x,4.11,.075),(.27,.28,.15),"steel",c,r,.017)
    box("Rear_beam",(0,4.11,2.69),(12.43,.22,.17),"graphite",c,r,.017)
    for y in (1.75,-.60):
        box("Side_structural_column",(-6.10,y,1.31),(.16,.16,2.62),"graphite",c,r,.012)
        box("Side_column_shoe",(-6.10,y,.075),(.26,.26,.14),"steel",c,r,.01)
    box("Side_beam",(-6.10,1.75,2.62),(.19,4.90,.16),"graphite",c,r,.012)
    # Alternating rear acoustic panels and open window bays, no transparent
    # surface depth-sorting problems in the browser.
    for x in (-4.92,0,4.92):
        box("Rear_infill",(x,4.16,1.33),(1.95,.115,1.37),"panel_white",c,r,.016)
        for i in range(7):
            box("Wall_rib",(x-.75+i*.25,4.089,1.32),(.036,.025,1.26),"stone_dark",c,r,.003)
    for x in (-2.52,2.52):
        box("Rear_window_sill",(x,4.11,.68),(2.22,.23,.09),"steel",c,r,.01)
        box("Rear_window_lintel",(x,4.11,2.15),(2.22,.16,.08),"steel",c,r,.008)
        for j in (-.67,0,.67):
            box("Window_mullion",(x+j,4.11,1.42),(.036,.065,1.43),"steel",c,r,.003)
    # Three partial roof trusses: no front roof, leave clear selection access.
    for x in (-3.78,1.28,6.08):
        box("Cantilever_truss",(x,3.24,2.60),(.12,1.68,.14),"graphite",c,r,.008)
        line("Truss_brace",[(x,4.10,2.05),(x,2.45,2.60)],.035,"steel",c,r)
    # Raised rear distribution ladder, visible piping and cable bundles.
    for y in (3.48,3.82):
        box("Tray_rail",(0,y,2.14),(11.7,.045,.09),"steel",c,r,.005)
    for i in range(40):
        box("Tray_crossbar",(-5.7+i*.29,3.65,2.11),(.04,.37,.04),"steel",c,r,.002)
    for y,z,m in [(3.54,2.23,"vermilion"),(3.65,2.23,"pipe"),(3.76,2.23,"route_ochre")]:
        line("Distribution_header",[(-5.70,y,z),(5.70,y,z)],.039,m,c,r)
    for x in (-4.90,4.93):
        for offset,m in [(-.13,"vermilion"),(.13,"pipe")]:
            line("Service_drop",[(x+offset,3.62,2.22),(x+offset,3.17,2.22),
                (x+offset,3.17,.10)],.036,m,c,r)
    # Flat contrasting service strips beside the aisle, never through equipment.
    for x in (-3.57,3.57):
        box("Service_channel",(x,0,.014),(.28,6.82,.027),"sand",c,r,.004)
        for shift,m in [(-.072,"vermilion"),(0,"route_green"),(.072,"route_ochre")]:
            box("Service_route",(x+shift,0,.032),(.025,6.70,.012),m,c,r,.001)
    for x in (-2.94,2.94):
        box("Central_aisle_edge",(x,0,.009),(.038,2.00,.016),"vermilion",c,r,0)
    # LEVEL 02: open rear mezzanine. Deck is behind compute rows so the ground
    # level stays visible from the default camera and can be selected.
    box("Mezzanine_deck",(0,3.17,UPPER_LEVEL-.15),(11.85,2.15,.24),"graphite",c,r,.025)
    for ix in range(12):
        for iy in range(2):
            box("Mezzanine_tile",(-5.42+ix*.985,2.66+iy*1.015,UPPER_LEVEL-.014),
                (.972,1.0,.028),"tile" if (ix+iy)%4 else "ivory",c,r,.002)
    # Deck face and exposed edge support beams.
    box("Mezzanine_front_fascia",(0,2.085,UPPER_LEVEL-.12),(11.88,.10,.26),"graphite",c,r,.012)
    label("Level_02_label","LEVEL 02   /   POWER + NETWORK",(0,2.025,UPPER_LEVEL-.10),.132,"white_mark",c,r,True)
    for x in (-5.82,-3.22,0,3.22,5.82):
        box("Mezzanine_under_beam",(x,3.10,UPPER_LEVEL-.35),(.16,2.05,.17),"steel",c,r,.008)
        box("Mezzanine_support_column",(x,2.18,1.37),(.16,.16,2.74),"graphite",c,r,.01)
        box("Mezzanine_column_foot",(x,2.18,.055),(.28,.26,.11),"steel",c,r,.008)
    # Thin railings at rear and side; front rails stay low so upper equipment
    # and status lights remain legible.
    for x in (-5.85,-3.9,-1.95,0,1.95,3.9,5.85):
        box("Upper_safety_post",(x,4.13,UPPER_LEVEL+.42),(.065,.065,.84),"graphite",c,r,.004)
    for z in (.42,.84):
        box("Rear_upper_guardrail",(0,4.13,UPPER_LEVEL+z),(11.80,.055,.055),"graphite",c,r,.004)
    for x in (-5.86,5.86):
        for y in (2.20,3.16,4.13):
            if x<0 and y==2.20: continue
            box("Upper_side_post",(x,y,UPPER_LEVEL+.42),(.065,.065,.84),"graphite",c,r,.004)
        for z in (.42,.84):
            box("Upper_side_rail",(x,3.65 if x<0 else 3.16,UPPER_LEVEL+z),(.055,.96 if x<0 else 1.95,.055),"graphite",c,r,.004)
    # A low open guardrail along the deck face, leaving the stair entrance clear.
    for x in (-5.85,-3.75,-1.65,.45,2.55,4.63):
        box("Upper_front_post",(x,2.15,UPPER_LEVEL+.37),(.055,.055,.74),"graphite",c,r,.003)
    for z in (.37,.74):
        box("Upper_front_guardrail",(-.61,2.15,UPPER_LEVEL+z),(10.48,.045,.045),"graphite",c,r,.003)
    # Wide stair flight on the right-hand service aisle; empty space below.
    stair_x=5.25
    steps=16
    start_y=-3.14
    run=(2.09-start_y)/steps
    rise=UPPER_LEVEL/steps
    for i in range(steps):
        y=start_y+(i+.5)*run
        z=(i+1)*rise
        box("Stair_tread",(stair_x,y,z-.049),(.93,run+.025,.098),"steel",c,r,.007)
        box("Stair_antislip",(stair_x,y-run*.38,z+.005),(.83,.032,.010),"rubber",c,r,.001)
    for side in (-1,1):
        x=stair_x+side*.48
        line("Stair_stringer",[(x,start_y,0),(x,2.09,UPPER_LEVEL-.14)],.07,"graphite",c,r)
        line("Stair_handrail",[(x,start_y,.85),(x,2.09,UPPER_LEVEL+.85)],.035,"graphite",c,r)
        for i in (0,4,8,12,15):
            y=start_y+(i+.5)*run
            z=(i+1)*rise
            box("Stair_rail_post",(x,y,z+.391),(.06,.06,.78),"graphite",c,r,.004)
    # Upper platform floor cable ladders and equipment zone markings.
    for x in (-5.20,-3.9,-2.6,-1.3,0,1.3,2.6,3.9,5.20):
        box("Upper_cable_tray_rung",(x,3.96,UPPER_LEVEL+.043),(.07,.33,.055),"steel",c,r,.002)
    for y in (3.79,4.12):
        box("Upper_cable_tray_rail",(0,y,UPPER_LEVEL+.064),(10.6,.045,.08),"steel",c,r,.004)
    label("Upper_Network_label","D / NETWORK",(-3.0,2.4,UPPER_LEVEL+.012),.16,"charcoal",c,r)
    label("Upper_Power_label","C / POWER",(3.0,2.4,UPPER_LEVEL+.012),.16,"charcoal",c,r)
    for ix in range(5):
        box("Landing_hazard_stripe",(4.83+ix*.17,2.40,UPPER_LEVEL+.014),(.105,.26,.018),"vermilion",c,r,.001)
    # Level 00: exposed utility trench, visible through the front cutaway.
    # This is passive infrastructure, not extra database-monitored equipment.
    box("Trench_bottom",(0,-3.63,-.39),(5.94,1.30,.045),"graphite",c,r,.004)
    for x in (-2.8,-2.1,-1.4,-.7,0,.7,1.4,2.1,2.8):
        box("Trench_ladder_crossbar",(x,-3.64,-.32),(.075,.95,.075),"steel",c,r,.005)
    for y,m in [(-4.01,"vermilion"),(-3.86,"copper"),(-3.70,"Cable_network"),(-3.53,"pipe"),(-3.36,"route_green")]:
        for j in range(2):
            yy=y+j*.048
            line("Underfloor_bundle",[(-2.98,yy,-.20),(2.98,yy,-.20)],.030,m,c,r)
        for x in (-2.8,-1.4,0,1.4,2.8):
            box("Cable_bundle_strap",(x,y+.024,-.165),(.055,.11,.018),"steel",c,r,.002)
    for x in (-2.99,2.99):
        box("Trench_border",(x,-3.63,.014),(.08,1.29,.035),"vermilion",c,r,.004)
    box("Trench_rear_border",(0,-3.01,.014),(5.98,.065,.035),"graphite",c,r,.004)
    label("Trench_Label","LEVEL 00 / SERVICE BUS",(0,-3.70,-.35),.145,"white_mark",c,r)
    # Side cooling headers, vertical pipe flanges, tie brackets.
    for z,matname in [(1.98,"pipe"),(2.20,"copper")]:
        line("Cooling_distribution",[(-5.45,-1.7,z),(-5.45,2.65,z),(-5.45,3.62,z),(-5.15,3.82,z)],.062,matname,c,r)
        for y in (-1.6,-.6,.4,1.4,2.4):
            cylinder("Cooling_flange",(-5.45,y,z),.095,.055,"steel",c,r,"Y",20)
    # Open longitudinal overhead cable ladders alongside racks, clear of their tops.
    for x in (-3.15,3.15):
        for offset in (-.14,.14):
            box("Overhead_cable_rail",(x+offset,.02,2.47),(.045,4.08,.095),"steel",c,r,.004)
        for i in range(15):
            box("Overhead_ladder_rung",(x,-1.88+i*.27,2.43),(.28,.045,.04),"steel",c,r,.002)
        for j,m in enumerate(("Cable_network","Cable_power","Cable_cooling")):
            xx=x+(j-1)*.095
            line("Overhead_containment",[(xx,-1.95,2.52),(xx,1.98,2.52),(xx,2.14,2.72)],.025,m,c,r)
        for y in (-1.8,1.95):
            box("Overhead_support",(x,y,1.17),(.09,.09,2.34),"graphite",c,r,.005)
    # Rear foundation extension, supporting the tall third-level lab.
    box("Rear_foundation",(0,6.0,-.72),(14.25,2.84,.21),"graphite",c,r,.045)
    box("Rear_foundation_upper",(0,6.0,-.515),(14.08,2.84,.20),"sand",c,r,.025)
    box("Rear_service_apron",(0,6.0,-.21),(13.90,2.84,.41),"graphite",c,r,.02)
    # Level 03: resilience and continuity lab, raised further back to maintain
    # a clear view of all lower operational floors.
    box("Resilience_deck",(0,5.93,TOP_LEVEL-.15),(11.90,2.36,.24),"graphite",c,r,.025)
    for ix in range(12):
        for iy in range(2):
            box("Resilience_tile",(-5.42+ix*.985,5.34+iy*1.16,TOP_LEVEL-.014),(.972,1.145,.028),
                "ivory" if (ix+iy)%4 else "tile",c,r,.002)
    box("Resilience_fascia",(0,4.73,TOP_LEVEL-.12),(11.92,.10,.25),"graphite",c,r,.008)
    label("Level_03_label","LEVEL 03   /   RESILIENCE LAB",(0,4.67,TOP_LEVEL-.10),.145,"white_mark",c,r,True)
    for x in (-5.82,-2.9,0,2.9,5.82):
        for y in (4.85,6.94):
            box("Resilience_column",(x,y,TOP_LEVEL/2),(.18,.18,TOP_LEVEL-.24),"graphite",c,r,.012)
            box("Resilience_column_shoe",(x,y,.075),(.28,.28,.15),"steel",c,r,.008)
            box("Top_beam_bracket",(x,y,TOP_LEVEL-.45),(.24,.24,.17),"steel",c,r,.009)
        box("Resilience_underbeam",(x,5.93,TOP_LEVEL-.35),(.16,2.1,.14),"steel",c,r,.007)
    for y in (4.85,6.94):
        box("Resilience_horizontal_beam",(0,y,2.86),(11.78,.16,.15),"graphite",c,r,.008)
    for x in (-5.82,5.82):
        line("Resilience_diagonal_brace",[(x,4.85,.30),(x,6.94,2.70)],.055,"steel",c,r)
        line("Resilience_diagonal_brace",[(x,6.94,2.95),(x,4.85,5.24)],.055,"steel",c,r)
    # Rear safety rail and open front rail (left landing unobstructed).
    for y in (4.82,7.02):
        for x in (-5.80,-3.8,-1.9,0,1.9,3.8,5.80):
            box("Resilience_rail_post",(x,y,TOP_LEVEL+.40),(.06,.06,.80),"graphite",c,r,.004)
        for z in (.40,.80):
            box("Resilience_guardrail",(0,y,TOP_LEVEL+z),(11.65,.045,.045),"graphite",c,r,.003)
    for y in (4.88,5.96,7.00):
        box("Resilience_right_post",(5.82,y,TOP_LEVEL+.4),(.06,.06,.8),"graphite",c,r,.004)
    for z in (.4,.8):
        box("Resilience_right_rail",(5.82,5.94,TOP_LEVEL+z),(.045,2.18,.045),"graphite",c,r,.003)
    # Side-access stair rising from the second-level landing to the third.
    stair_x=-6.38
    box("Level2_left_bridge",(-6.36,2.63,UPPER_LEVEL-.10),(.88,.95,.20),"graphite",c,r,.012)
    box("Level3_left_bridge",(-6.36,6.82,TOP_LEVEL-.10),(.88,.86,.20),"graphite",c,r,.012)
    nsteps=15; sy=2.92; ey=6.49
    run=(ey-sy)/nsteps; rise=(TOP_LEVEL-UPPER_LEVEL)/nsteps
    for i in range(nsteps):
        y=sy+(i+.5)*run; z=UPPER_LEVEL+(i+1)*rise
        box("Level3_stair_tread",(stair_x,y,z-.042),(.87,run+.02,.084),"steel",c,r,.005)
        box("Level3_antislip",(stair_x,y-run*.36,z+.003),(.76,.022,.008),"rubber",c,r,0)
    for side in (-1,1):
        x=stair_x+side*.45
        line("Level3_stair_stringer",[(x,sy,UPPER_LEVEL-.11),(x,ey,TOP_LEVEL-.11)],.062,"graphite",c,r)
        line("Level3_stair_handrail",[(x,sy,UPPER_LEVEL+.80),(x,ey,TOP_LEVEL+.80)],.033,"graphite",c,r)
        for i in (0,4,8,12,14):
            y=sy+(i+.5)*run; z=UPPER_LEVEL+(i+1)*rise
            box("Level3_stair_post",(x,y,z+.38),(.055,.055,.76),"graphite",c,r,.004)
    # Vertical service spine with cable-ladder rungs and flanges.
    for x in (-5.35,5.30):
        for off in (-.15,.15):
            box("Vertical_spine_rail",(x+off,4.45,2.72),(.05,.08,5.40),"steel",c,r,.004)
        for j in range(19):
            box("Vertical_spine_rung",(x,4.45,.25+j*.27),(.33,.065,.045),"steel",c,r,.002)
        for j,m in enumerate(("pipe","Cable_power","Cable_network")):
            xx=x+(j-1)*.095
            line("Vertical_spine_service",[(xx,4.45,.12),(xx,4.45,TOP_LEVEL+.09),(xx,6.62,TOP_LEVEL+.09)],.031,m,c,r)
    for y in (6.59,6.97):
        box("Top_service_ladder_rail",(0,y,TOP_LEVEL+.055),(10.7,.045,.09),"steel",c,r,.004)
    for i in range(23):
        box("Top_service_rung",(-5.25+i*.47,6.78,TOP_LEVEL+.032),(.065,.39,.045),"steel",c,r,.002)
    label("Top_lab_compute","A / RESERVE COMPUTE",(-1.55,5.08,TOP_LEVEL+.012),.15,"charcoal",c,r)
    label("Top_lab_utility","POWER + NETWORK",(2.7,5.08,TOP_LEVEL+.012),.15,"charcoal",c,r)
    # Horizontal dark rail on front of plinth for clear large zone labels.
    box("Front_fascia",(0,-4.56,-.517),(12.54,.035,.17),"graphite",c,r,.006)
    label("Front_identity","twinops.  /  INFRASTRUCTURE",(-3.95,-4.59,-.505),.115,"white_mark",c,r,True)
    label("Front_section","DATA CENTRE  /  CUTAWAY",(3.8,-4.59,-.505),.115,"white_mark",c,r,True)
    for text,x,y in [("A / COMPUTE",0,2.85),("B / COOLING",-4.9,-2.72),
                     ("SERVICE ACCESS",4.0,-3.71),("LEVEL 01 / COMPUTE",0,-2.74)]:
        label("Zone_"+text[0],text,(x,y,.012),.18,"charcoal",c,r)
    for x in (-5.48,5.48):
        for i in range(6):
            box("Safety_bar",(x-.25+i*.10,-3.73,.013),(.047,.26,.013),"vermilion",c,r,0).rotation_euler.z=-PI/4
    return c,r

def build_dependency_routes(facility, records):
    c,r=facility
    rr=empty("DependencyRoutes",c,r)
    by_code={a["code"]:a for a in records}
    categories={"COOLING":"Cable_cooling","UPS":"Cable_power","NETWORK":"Cable_network"}
    # Cable tracks along each rear cabinet row: detailed support brackets, no roof blocking racks.
    for sign in (1,-1):
        y=sign*2.18
        for x in (-2.95,-1.5,0,1.5,2.95):
            box("Cable_tray_support",(x,y,.045),(.13,.53,.07),"steel",c,r,.005)
        for edge in (-.25,.25):
            box("Cable_tray_edge",(0,y+edge,.047),(6.1,.038,.067),"graphite",c,r,.004)
    for x in (-3.36,3.36):
        for i in range(12):
            box("Riser_support",(x,-2.85+i*.51,.02),(.19,.055,.035),"steel",c,r,.002)
    for a in records:
        tx,ty,tz=a["_blenderPosition"]
        for n,source in enumerate(a["dependencyCodes"]):
            origin=by_code[source]
            sx,sy,sz=origin["_blenderPosition"]
            typ=origin["type"]
            matname=categories.get(typ,"Cable_network")
            k=int(a["code"].split("-")[1])-1
            lane=(k%4)*.038+n*.055
            h=.085+n*.045+(k%4)*.012
            upper_y=3.86+lane*.65
            upper_h=UPPER_LEVEL+h
            if tz>=TOP_LEVEL-.01:
                h3=TOP_LEVEL+.10+n*.045+(k%4)*.012
                y3=6.60+n*.055+(k%4)*.025
                if sz<TOP_LEVEL-.01:
                    # The original core switch feeds NET-03 across levels.
                    rise_x=-5.35+.10*n
                    h2=UPPER_LEVEL+.12
                    pts=[(sx,sy+.34,sz+.28),(sx,sy+.34,h2),(sx,3.94,h2),
                         (rise_x,3.94,h2),(rise_x,4.45,h2),(rise_x,4.45,h3),
                         (rise_x,y3,h3)]
                else:
                    pts=[(sx+(n-1)*.10,sy+.48,sz+.28),(sx+(n-1)*.10,sy+.48,h3),
                         (sx+(n-1)*.10,y3,h3)]
                pts.extend([(tx+(n-1)*.10,y3,h3),
                            (tx+(n-1)*.10,ty+.48,h3),(tx+(n-1)*.10,ty+.48,tz+.30)])
            elif sz>0 and tz>0:
                # UPS to network on the mezzanine. Routed behind cabinet rows.
                pts=[(sx+.1*k,sy+.44,sz+.30),(sx+.1*k,sy+.44,upper_h),
                    (sx+.1*k,upper_y,upper_h),(tx+.1*k,upper_y,upper_h),
                    (tx+.1*k,ty+.33,upper_h),(tx+.1*k,ty+.33,tz+.29)]
            else:
                # Ground-floor branches from rear aisle. Elevated feeds descend
                # through dedicated risers against the rear support structure.
                if sz>0:
                    corridor=(-3.42-lane) if typ=="NETWORK" else (3.42+lane)
                    # Cable shared runs are staggered, not coincident.
                    riser_y=3.83+lane*.55
                    pts=[(sx+(n-1)*.09,sy+.43,sz+.29),
                         (sx+(n-1)*.09,sy+.43,upper_h),
                         (sx+(n-1)*.09,upper_y,upper_h),
                         (corridor,upper_y,upper_h),
                         (corridor,riser_y,upper_h),(corridor,riser_y,h)]
                    start=pts[-1]
                else:
                    corridor=-3.25-lane
                    start=(sx+.56,sy+(k%4-.5)*.025,.30)
                    pts=[start,(start[0],start[1],h),(corridor,start[1],h)]
                if a["type"]=="SERVER":
                    row=1 if ty>0 else -1
                    track_y=row*(2.02+lane)
                    pts.extend([(corridor,track_y,h),(tx+(n-1)*.105,track_y,h),
                        (tx+(n-1)*.105,ty+row*.50,h),(tx+(n-1)*.105,ty+row*.50,.29)])
                else:
                    # Elevated UPS power feed to lower cooling equipment.
                    rear_y=3.68-lane
                    end=(tx+.55,ty,.29)
                    pts.extend([(corridor,rear_y,h),(-3.45-lane,rear_y,h),
                                (-3.45-lane,ty,h),(end[0],ty,h),end])
            # Eliminate coincident points for clean polyline geometry.
            pts=[pt for i,pt in enumerate(pts) if i==0 or pt!=pts[i-1]]
            wire=line("DependencyRoute__"+source+"__"+a["code"],pts,.022,matname,c,rr)
            wire["sourceCode"]=source
            wire["targetCode"]=a["code"]
            wire["routeKind"]=typ
    # Riser clamps around the exposed vertical cable bundles.
    for x in (-3.5,3.5):
        for z in (.35,.90,1.45,2.00,2.55):
            box("Vertical_riser_clamp",(x,3.90,z),(.28,.14,.055),"steel",c,r,.004)
    # Realistic overhead pipe elbows and insulated service feeder bends.
    for x in (-4.90,4.93):
        for j in range(2):
            xj=x+(-.15 if j==0 else .15)
            m="pipe" if j==0 else "copper"
            line("Overhead_service_bend",[(xj,3.55,2.23),(xj,3.0,2.23),
                (xj,2.78,2.05),(xj,2.78,.45)],.045,m,c,r)
            cylinder("Service_joint",(xj,2.78,1.05),.075,.10,"steel",c,r)
    # More floor details: perforated ventilation panels in the cold aisle.
    for x in (-2.34,-.78,.78,2.34):
        box("Cold_aisle_grille",(x,.10,.013),(.64,.63,.026),"steel",c,r,.004)
        for i in range(9):
            box("Grille_slot",(x,.10-.255+i*.061,.028),(.54,.022,.006),"vent",c,r,0)
    return rr


def compact(collection,root):
    # Join simple small static meshes by material + parent, keeping bevelled
    # cabinet bodies, curved pipes, text and animation anchors intact.
    bpy.context.view_layer.update()
    groups={}
    for obj in list(collection.objects):
        if obj.type != "MESH" or obj.name.startswith("StatusIndicator"):
            continue
        if max(obj.dimensions) > .70 and len(obj.modifiers):
            continue
        parent=obj.parent or root
        material=obj.data.materials[0] if obj.data.materials else None
        groups.setdefault((parent,material),[]).append(obj)
    for (parent,material),objects in groups.items():
        if len(objects)<2: continue
        verts=[]; faces=[]; smooth=[]
        for obj in objects:
            transform=parent.matrix_world.inverted_safe() @ obj.matrix_world
            offset=len(verts)
            verts.extend(tuple(transform @ v.co) for v in obj.data.vertices)
            faces.extend(tuple(offset+i for i in p.vertices) for p in obj.data.polygons)
            smooth.extend(p.use_smooth for p in obj.data.polygons)
        name="Detail_"+(material.name if material else "neutral")
        o=mesh_object(name,verts,faces,collection,None,parent,(0,0,0))
        if material:o.data.materials.append(material)
        for poly,value in zip(o.data.polygons,smooth): poly.use_smooth=value
        for obj in objects: bpy.data.objects.remove(obj,do_unlink=True)
    bpy.context.view_layer.update()

def export_glb(path, collections):
    # Selection is set using the view layer, not bpy.ops.object.select_all.
    view_layer=bpy.context.view_layer
    view_layer.update()
    selected = [o for c in collections for o in c.objects]
    for o in view_layer.objects:
        o.select_set(False)
    for o in selected:
        o.select_set(True)
    active=selected[0] if selected else None
    view_layer.objects.active=active
    # Text Editor does not necessarily expose .object or .selected_objects.
    # Pass them explicitly to the exporter and prefer a VIEW_3D area if one exists.
    overrides={"selected_objects":selected,"active_object":active,"object":active}
    screen=getattr(bpy.context,"screen",None)
    if screen:
        area=next((a for a in screen.areas if a.type=="VIEW_3D"),None)
        if area:
            region=next((r for r in area.regions if r.type=="WINDOW"),None)
            if region:
                overrides.update(area=area,region=region)
    with bpy.context.temp_override(**overrides):
        bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB",
                                  use_selection=True, export_apply=True,
                                  export_extras=True, export_yup=True,
                                  export_cameras=False, export_lights=False)

def instantiate(template, collection, code, pos, rot):
    src_col,root=template
    mapping={}
    for src in src_col.objects:
        new=src.copy()
        # Mesh and curve data stay linked; browser can instance/reuse GLB data.
        new.name=f"{code}__{src.name}"
        collection.objects.link(new)
        mapping[src]=new
    for src,new in mapping.items():
        new.parent=mapping.get(src.parent)
        new.matrix_parent_inverse=src.matrix_parent_inverse.copy()
    top=mapping[root]
    top.name=code
    top.location=pos
    top.rotation_euler.z=rot
    top["assetId"]=code
    top["assetCode"]=code
    return top

def make_layout():
    layout=[]
    def add(code,kind,zone,pos,rot,dependencies):
        model={"SERVER":"server_rack.glb","COOLING":"cooling_unit.glb",
               "UPS":"ups_unit.glb","NETWORK":"network_switch.glb"}[kind]
        x,y,z=pos
        layout.append({
            "id":code,"code":code,"type":kind,"zone":zone,
            "modelKey":kind.lower(),"model":model,"slot":f"{zone}-{code}",
            "position":{"x":x,"y":z,"z":-y},
            "rotation":{"x":0,"y":rot,"z":0},
            "dependencyCodes":dependencies,
            "_blenderPosition":pos,"_blenderRotation":rot
        })
    for i,x in enumerate((-2.34,-.78,.78,2.34)):
        add(f"RACK-{i+1:02}","SERVER","A",(x,1.28,0),0,["COOL-01","UPS-01","NET-01"])
        add(f"RACK-{i+5:02}","SERVER","A",(x,-1.05,0),PI,["COOL-02","UPS-02","NET-02"])
    for i,y in enumerate((1.45,-1.45)):
        add(f"COOL-{i+1:02}","COOLING","B",(-4.89,y,0),PI/2,[f"UPS-{i+1:02}"])
        add(f"UPS-{i+1:02}","UPS","C",(2.18+i*1.65,3.30,UPPER_LEVEL),0,[])
    for i,x in enumerate((-1.25,1.25)):
        add(f"NET-{i+1:02}","NETWORK","D",(-3.80+i*1.65,3.30,UPPER_LEVEL),0,[f"UPS-{i+1:02}"])
    add("COOL-03","COOLING","B",(-4.65,5.92,TOP_LEVEL),0,["UPS-03"])
    add("RACK-09","SERVER","A",(-2.36,5.92,TOP_LEVEL),0,["COOL-03","UPS-03","NET-03"])
    add("RACK-10","SERVER","A",(-.70,5.92,TOP_LEVEL),0,["COOL-03","UPS-03","NET-03"])
    add("NET-03","NETWORK","D",(1.30,5.92,TOP_LEVEL),0,["UPS-03","NET-01"])
    add("UPS-03","UPS","C",(3.73,5.92,TOP_LEVEL),0,[])
    return sorted(layout,key=lambda item:("SERVER","COOLING","UPS","NETWORK").index(item["type"]))

def stage():
    c=col("Render_Studio")
    # Render-only stage: not included in GLB.
    box("Studio_ground",(0,0,-.86),(200,200,.05),"ivory",c,None,0)
    scene=bpy.context.scene
    world=bpy.data.worlds.new("Ivory_Studio") if not scene.world else scene.world
    scene.world=world
    world.use_nodes=True
    world.node_tree.nodes["Background"].inputs[0].default_value=(.63,.60,.54,1)
    world.node_tree.nodes["Background"].inputs[1].default_value=.35
    def area(name,xyz,energy,size,target):
        d=bpy.data.lights.new(name,"AREA")
        d.energy=energy
        d.shape="DISK"
        d.size=size
        o=bpy.data.objects.new(name,d)
        c.objects.link(o)
        o.location=xyz
        o.rotation_euler=(Vector(target)-o.location).to_track_quat("-Z","Y").to_euler()
    area("Key_softbox",(-8,-10,19),4000,11,(0,2,2))
    area("Fill_softbox",(12,-2,16),2200,10,(0,2,2))
    area("Rim_softbox",(1,13,18),3200,9,(0,2,2))
    d=bpy.data.cameras.new("Editorial_Orthographic")
    o=bpy.data.objects.new("Editorial_Orthographic",d)
    c.objects.link(o)
    o.location=(17,-26,25)
    o.rotation_euler=(Vector((0,1.4,2.8))-o.location).to_track_quat("-Z","Y").to_euler()
    d.type="ORTHO"
    d.ortho_scale=23.8
    scene.camera=o
    return c

def resolve_output(requested):
    # A Blender text block may be unsaved and its current working directory can
    # be Program Files. Never use // or the working directory as the default.
    if requested is not None:
        out = Path(requested).expanduser().resolve()
        out.mkdir(parents=True, exist_ok=True)
        return out
    candidates = []
    if os.name == "nt":
        project = Path("C:/Friega")
        if project.is_dir():
            candidates.append(project / "models_v5")
    candidates.append(Path.home() / "TwinOps" / "models_v5")
    for candidate in candidates:
        try:
            candidate.mkdir(parents=True, exist_ok=True)
            # Confirm that files, not only directories, can be written.
            import tempfile
            with tempfile.NamedTemporaryFile(dir=candidate, prefix=".twinops_write_"):
                pass
            return candidate.resolve()
        except OSError:
            continue
    raise PermissionError("Cannot create a writable TwinOps models folder. Use --output with a folder you own.")

def main():
    opt=args()
    out=resolve_output(opt.output)
    print(f"TwinOps output directory: {out}")
    reset()
    facility=build_facility()
    print("Facility geometry created",flush=True)
    records=make_layout()
    build_dependency_routes(facility,records)
    compact(facility[0],facility[1])
    print("Facility compacted",flush=True)
    export_glb(out/"facility.glb",[facility[0]])
    for kind,fn,filename in [
        ("SERVER",make_rack,"server_rack.glb"),("COOLING",make_cooling,"cooling_unit.glb"),
        ("UPS",make_ups,"ups_unit.glb"),("NETWORK",make_network,"network_switch.glb")]:
        template=fn()
        compact(template[0],template[1])
        TEMPLATES[kind]=template
        export_glb(out/filename,[template[0]])
    assembled=col("TwinOps_Interactive_Assets")
    for asset in records:
        top=instantiate(TEMPLATES[asset["type"]],assembled,asset["code"],
                        asset["_blenderPosition"],asset["_blenderRotation"])
        top["category"]=asset["type"]
        top["zone"]=asset["zone"]
    # Template originals are no longer needed in the assembled scene.
    for c,_root in TEMPLATES.values():
        for o in list(c.objects):
            bpy.data.objects.remove(o,do_unlink=True)
        bpy.data.collections.remove(c)
    bpy.context.view_layer.update()
    export_glb(out/"facility_preview.glb",[facility[0],assembled])
    manifest={
        "version":1,"units":"metres","coordinateSystem":"glTF / Three.js right-handed Y-up",
        "facilityModel":"facility.glb","assembledPreview":"facility_preview.glb",
        "note":"position is a JSON object in Three.js axes (Blender x,y,z -> x,z,-y); rotations are Euler radians. Asset codes are stable seed keys, not MongoDB ObjectIds. Resolve dependencyCodes to database IDs during seeding.",
        "assets":[{k:v for k,v in a.items() if not k.startswith("_")} for a in records]
    }
    (out/"layout.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
    stage()
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.samples=max(1,opt.samples)
    scene.cycles.use_denoising=False  # portable across builds without OpenImageDenoise
    scene.render.resolution_x=max(600,opt.resolution)
    scene.render.resolution_y=round(scene.render.resolution_x*.73)
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.filepath=str(out/"preview.png")
    scene.view_settings.view_transform="AgX"
    # Useful camera view when the saved .blend is opened.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=="VIEW_3D":
                area.spaces.active.region_3d.view_perspective="CAMERA"
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"twinops.blend"))
    if not opt.skip_render:
        # Illustrative visual only. GLBs and saved blend are the default state.
        for obj in assembled.objects:
            if "__StatusIndicator" in obj.name:
                code=obj.name.split("__")[0]
                if code in {"NET-01","RACK-01","RACK-02","RACK-03","RACK-04","NET-03","RACK-09","RACK-10"}:
                    obj.data=obj.data.copy()
                    obj.data.materials.clear()
                    obj.data.materials.append(MATERIALS["Status_CRITICAL" if code=="NET-01" else "Status_WARNING"])
        for obj in facility[0].objects:
            if obj.name.startswith(("DependencyRoute__NET-01__","DependencyRoute__NET-03__")):
                obj.data=obj.data.copy()
                obj.data.materials.clear()
                obj.data.materials.append(MATERIALS["Cable_risk"])
        bpy.ops.render.render(write_still=True)
    print(f"TwinOps complete: {len(records)} assets -> {out}")

if __name__=="__main__":
    main()
